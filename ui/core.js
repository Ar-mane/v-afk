"use strict";

/*
 * Shared app logic for every UI design: talks to the Rust backend (or a fake one
 * in a plain browser), and turns its events into easy-to-render values.
 *
 *   VAFK.onState(fn)   called with every backend snapshot
 *   VAFK.progress()    { value: 0..1, kind: "move" | "rest" | null } for rings/bars
 *   VAFK.activity()    "Paused" | "Getting ready" | "Moving" | "Jumping" | "Resting"
 *   VAFK.restLeft()    seconds until the next move, or 0
 *   VAFK.history       recent moves: [{ t, dur }] (ms timestamps)
 *   VAFK.scenarios     saved patterns: [{ pattern, enabled }] ("W A S D", space = jump, "." = wait)
 *   VAFK.saveScenarios(list)  cleans, stores and applies them
 */
(() => {
  const params = new URLSearchParams(location.search);
  const tauri = window.__TAURI__ ?? fakeBackend(params.has("demo"));
  const listeners = new Set();
  const history = [];
  const quitHooks = [];
  const HISTORY_MS = 120_000;

  let snap = null;
  let scenarios = [];
  let segment = null; // { start, dur, from, to, kind }

  function handle(s) {
    const now = Date.now();
    const isNewMove =
      s.phase === "input" && s.key && (!snap || snap.pos !== s.pos || snap.scenario !== s.scenario || snap.phase !== "input");

    if (isNewMove) history.push({ t: now, dur: s.run * s.msPerChar });
    while (history.length && now - history[0].t > HISTORY_MS) history.shift();

    const len = s.scenario.length || 1;
    if (s.phase === "input" && s.scenario) {
      segment = { start: now, dur: s.run * s.msPerChar, from: s.pos / len, to: (s.pos + s.run) / len, kind: "move" };
    } else if (s.phase === "cooldown") {
      if (!snap || snap.phase !== "cooldown") segment = { start: now, dur: s.cooldownMs, from: 1, to: 0, kind: "rest" };
    } else {
      segment = null;
    }

    snap = s;
    listeners.forEach((fn) => fn(s));
  }

  // The app presses keys in whatever window is focused, which may be this one:
  // never let a simulated Space/Enter click a button, and hide the WebView menu.
  // Text fields work only while paused, so the bot can't type into them.
  document.addEventListener("keydown", (e) => {
    const field = e.target.closest?.("input, textarea");
    if (field && !snap?.running) {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        field.blur();
      }
      return;
    }
    e.preventDefault();
  });
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  const pad = (n) => String(n).padStart(2, "0");

  window.VAFK = {
    history,
    get state() {
      return snap;
    },
    get scenarios() {
      return scenarios;
    },
    async loadScenarios() {
      scenarios = await tauri.core.invoke("get_scenarios");
      return scenarios;
    },
    async saveScenarios(list) {
      scenarios = await tauri.core.invoke("save_scenarios", { list });
      return scenarios;
    },
    onState(fn) {
      listeners.add(fn);
      if (snap) fn(snap);
    },
    toggle() {
      document.activeElement?.blur();
      tauri.core.invoke("toggle"); // the new state arrives as a `bot` event
    },
    /** Registers work (e.g. a pending save) that must finish before the app closes. */
    beforeQuit(fn) {
      quitHooks.push(fn);
    },
    async quit() {
      await Promise.allSettled(quitHooks.map((fn) => fn()));
      tauri.core.invoke("quit");
    },
    minimize: () => tauri.window.getCurrentWindow().minimize(),

    elapsed() {
      if (!snap) return 0;
      return snap.running ? Date.now() - snap.startedAt : snap.lastSessionMs;
    },
    clock(ms = VAFK.elapsed()) {
      const t = Math.max(0, Math.floor(ms / 1000));
      return `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`;
    },
    progress() {
      if (!segment) return { value: 0, kind: null };
      const f = Math.min(1, (Date.now() - segment.start) / segment.dur);
      return { value: segment.from + (segment.to - segment.from) * f, kind: segment.kind };
    },
    restLeft() {
      if (!segment || segment.kind !== "rest") return 0;
      return Math.max(0, Math.ceil((segment.start + segment.dur - Date.now()) / 1000));
    },
    activity() {
      if (!snap || !snap.running) return "Paused";
      if (snap.phase === "cooldown") return "Resting";
      if (!snap.scenario) return "Getting ready";
      if (!snap.key) return "Waiting";
      return snap.key === "SPACE" ? "Jumping" : "Moving";
    },

    /** Wires the standard window buttons and any [data-toggle] element. */
    bindChrome() {
      document.getElementById("min")?.addEventListener("click", VAFK.minimize);
      document.getElementById("close")?.addEventListener("click", VAFK.quit);
      document.querySelectorAll("[data-toggle]").forEach((el) => el.addEventListener("click", VAFK.toggle));
    },
  };

  tauri.event.listen("bot", (e) => handle(e.payload));
  tauri.core.invoke("snapshot").then(handle);

  /** Same events as the Rust bot, so designs can be previewed in a normal browser. */
  function fakeBackend(autoStart) {
    const subs = [];
    const KEYS = { A: "A", W: "W", S: "S", D: "D", " ": "SPACE" };
    let list = [
      "AAAAAAAAAAADDDDDDDDDD ",
      "ADADADADADADADADADAD",
      "SSSSSAAAAAAADDDDD ",
      "WWWWWAAAAAAAADDDDDDDDSSSSS ",
      "SSADADADADADSS ",
      "DDDDDDAAAAAASSSS ",
    ].map((pattern) => ({ pattern, enabled: true }));
    const clean = (l) =>
      l
        .map((x) => ({ pattern: [...x.pattern.toUpperCase()].filter((c) => "WASD .".includes(c)).join("").slice(0, 240), enabled: x.enabled }))
        .filter((x) => x.pattern);
    const nextPattern = () => {
      const on = list.filter((x) => x.enabled);
      return on.length ? on[state.cycles % on.length].pattern : null;
    };
    const state = {
      running: false, phase: "idle", startedAt: 0, lastSessionMs: 0, cycles: 0,
      scenario: "", pos: 0, run: 0, key: null, msPerChar: 500, cooldownMs: 5000,
    };
    let timer = 0;
    const emit = () => subs.forEach((fn) => fn({ payload: { ...state } }));
    const later = (fn, ms) => (timer = setTimeout(fn, ms));

    function play(pattern, i) {
      if (i >= pattern.length) {
        Object.assign(state, { cycles: state.cycles + 1, phase: "cooldown", key: null, pos: pattern.length, run: 0 });
        emit();
        return later(() => start(), state.cooldownMs);
      }
      let run = 1;
      while (pattern[i] !== " " && pattern[i + run] === pattern[i]) run++;
      Object.assign(state, { phase: "input", scenario: pattern, pos: i, run, key: KEYS[pattern[i]] ?? null });
      emit();
      later(() => play(pattern, i + run), run * state.msPerChar);
    }

    function start() {
      const pattern = nextPattern();
      if (pattern) play(pattern, 0);
      else later(start, 1000);
    }

    const commands = {
      snapshot: () => ({ ...state }),
      toggle() {
        clearTimeout(timer);
        if (state.running) {
          Object.assign(state, { running: false, phase: "idle", lastSessionMs: Date.now() - state.startedAt, scenario: "", key: null });
          emit();
        } else {
          Object.assign(state, { running: true, phase: "input", startedAt: Date.now() - (autoStart ? 754_000 : 0), cycles: autoStart ? 41 : 0, scenario: "" });
          emit();
          start();
        }
      },
      get_scenarios: () => list,
      save_scenarios: ({ list: l }) => (list = clean(l)),
      quit: () => {},
    };
    if (autoStart) setTimeout(() => commands.toggle(), 50);

    return {
      core: { invoke: async (cmd, args) => commands[cmd](args) },
      event: { listen: async (_name, fn) => subs.push(fn) },
      window: { getCurrentWindow: () => ({ minimize() {} }) },
    };
  }
})();
