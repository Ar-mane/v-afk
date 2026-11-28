"use strict";

/*
 * Scenario inventory: a sheet that slides over the main view.
 * Patterns are shown with "␣" for jumps (a plain space is invisible) and saved with " ".
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const ui = {
    sheet: $("sheet"),
    main: document.querySelector("main"),
    list: $("list"),
    empty: $("empty"),
    count: $("sc-count"),
    lock: $("lock"),
  };
  const JUMP = "␣";
  const ALLOWED = "WASD." + JUMP;
  const SAVE_DELAY = 350;

  /** Local copy, in display form: [{ pattern: "AA␣DD", enabled }]. */
  let items = [];
  let saveTimer = 0;
  let pending = false; // an edit is waiting for the debounce
  let saveError = "";

  const toDisplay = (p) => p.replaceAll(" ", JUMP);
  const toStored = (p) => p.replaceAll(JUMP, " ");

  function duration(pattern) {
    const s = pattern.length / 2;
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`;
  }

  /** Uppercases, turns spaces into ␣ and drops anything else, keeping the caret in place. */
  function tidy(field) {
    const caretAt = field.selectionStart;
    let out = "";
    let caret = 0;
    [...field.value].forEach((ch, i) => {
      const c = ch === " " ? JUMP : ch.toUpperCase();
      if (!ALLOWED.includes(c)) return;
      out += c;
      if (i < caretAt) caret++;
    });
    if (out !== field.value) {
      field.value = out;
      field.setSelectionRange(caret, caret);
    }
    return out;
  }

  function grow(field) {
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }

  function save(now = false) {
    clearTimeout(saveTimer);
    saveTimer = 0;
    pending = true;
    if (!now) {
      saveTimer = setTimeout(() => save(true), SAVE_DELAY);
      return Promise.resolve();
    }
    pending = false;
    return VAFK.saveScenarios(items.map((x) => ({ pattern: toStored(x.pattern), enabled: x.enabled })))
      .then(() => {
        saveError = "";
        updateMain();
      })
      .catch((err) => {
        saveError = String(err || "unknown error");
      })
      .finally(updateCount);
  }

  // Edits typed just before closing would otherwise wait out the debounce and be lost.
  VAFK.beforeQuit(() => (pending ? save(true) : undefined));

  function updateCount() {
    const on = items.filter((x) => x.enabled && x.pattern).length;
    ui.count.textContent = saveError ? `Not saved: ${saveError}` : `${on} of ${items.filter((x) => x.pattern).length} on`;
    ui.count.classList.toggle("error", !!saveError);
    ui.empty.hidden = items.length > 0;
  }

  /** Lets the main view know how many scenarios can run. */
  function updateMain() {
    document.dispatchEvent(new CustomEvent("scenarios"));
  }

  function row(item) {
    const li = document.createElement("li");
    li.className = "item";
    li.classList.toggle("off", !item.enabled);

    const toggle = document.createElement("button");
    toggle.className = "switch";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", item.enabled);
    toggle.setAttribute("aria-label", "Use this scenario");
    toggle.addEventListener("click", () => {
      item.enabled = !item.enabled;
      toggle.setAttribute("aria-checked", item.enabled);
      li.classList.toggle("off", !item.enabled);
      toggle.blur();
      updateCount();
      save(true);
    });

    const field = document.createElement("textarea");
    field.className = "pattern";
    field.rows = 1;
    field.spellcheck = false;
    field.maxLength = 240;
    field.placeholder = "e.g. AAAWWSDD␣␣DDWW";
    field.value = item.pattern;
    field.readOnly = !!VAFK.state?.running;

    const dur = document.createElement("span");
    dur.className = "dur";
    dur.textContent = item.pattern ? duration(item.pattern) : "";

    field.addEventListener("input", () => {
      item.pattern = tidy(field);
      dur.textContent = item.pattern ? duration(item.pattern) : "";
      grow(field);
      updateCount();
      save();
    });

    const del = document.createElement("button");
    del.className = "del";
    del.setAttribute("aria-label", "Delete scenario");
    del.innerHTML = '<svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" /></svg>';
    del.addEventListener("click", () => {
      items = items.filter((x) => x !== item);
      li.remove();
      updateCount();
      save(true);
    });

    li.append(toggle, field, dur, del);
    return li;
  }

  function render() {
    ui.list.replaceChildren(...items.map(row));
    ui.list.querySelectorAll("textarea").forEach(grow);
    updateCount();
  }

  async function open() {
    items = (await VAFK.loadScenarios()).map((x) => ({ pattern: toDisplay(x.pattern), enabled: x.enabled }));
    render();
    document.body.classList.add("sheet-open");
    ui.sheet.inert = false;
    ui.main.inert = true;
  }

  function close() {
    document.activeElement?.blur();
    if (items.some((x) => !x.pattern)) {
      items = items.filter((x) => x.pattern);
      save(true);
    }
    document.body.classList.remove("sheet-open");
    ui.sheet.inert = true;
    ui.main.inert = false;
  }

  function add() {
    if (VAFK.state?.running) return;
    const item = { pattern: "", enabled: true };
    items.unshift(item);
    const li = row(item);
    ui.list.prepend(li);
    ui.list.scrollTop = 0;
    updateCount();
    li.querySelector("textarea").focus({ preventScroll: true });
  }

  $("open-scenarios").addEventListener("click", open);
  $("back").addEventListener("click", close);
  $("add").addEventListener("click", add);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("sheet-open") && !e.target.closest("textarea")) close();
  });
  document.addEventListener("open-scenarios", open);

  // Patterns are read-only while the bot runs (it could type into them).
  VAFK.onState((s) => {
    ui.lock.hidden = !s.running;
    $("add").disabled = s.running;
    ui.list.querySelectorAll("textarea").forEach((f) => {
      f.readOnly = s.running;
      if (s.running) f.blur();
    });
  });

  VAFK.loadScenarios().then(updateMain);
})();
