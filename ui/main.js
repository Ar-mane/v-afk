"use strict";

const $ = (id) => document.getElementById(id);
const el = {
  status: $("status"),
  timer: $("timer"),
  activity: $("activity"),
  ring: $("ring"),
  moves: $("moves"),
  next: $("next"),
  cta: $("cta"),
  ctaBtn: $("cta-btn"),
  pulse: $("pulse"),
};
const RING_C = 2 * Math.PI * 100;
const WINDOW_MS = 7000; // how much time the pulse line shows
const ctx = el.pulse.getContext("2d");
let accent = ["#ff4655", "#ff8a5b"];

const enabledCount = () => VAFK.scenarios.filter((x) => x.enabled).length;
const canStart = () => enabledCount() > 0;

function updateCta() {
  const running = !!VAFK.state?.running;
  el.cta.textContent = running ? "Stop" : canStart() ? "Start" : "Add a scenario";
}

VAFK.bindChrome();
el.ctaBtn.addEventListener("click", () => {
  if (VAFK.state?.running || canStart()) VAFK.toggle();
  else document.dispatchEvent(new CustomEvent("open-scenarios"));
});
document.addEventListener("scenarios", updateCta);

VAFK.onState((s) => {
  document.body.dataset.state = s.running ? "active" : "idle";
  el.status.textContent = s.running ? "Active" : "Paused";
  updateCta();
  el.moves.textContent = s.cycles;
  const css = getComputedStyle(document.body);
  accent = [css.getPropertyValue("--a1").trim(), css.getPropertyValue("--a2").trim()];
});

const gauss = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));

/** Heartbeat-like signal: a beat when a move starts, a soft wave while it lasts. */
function signal(t, running) {
  if (!running) return 0;
  let v = 0.03 * Math.sin(t / 210) + 0.02 * Math.sin(t / 97);
  for (const m of VAFK.history) {
    const d = t - m.t;
    if (d < 0 || d > m.dur + 400) continue;
    v += gauss(d, 120, 22) - 0.35 * gauss(d, 80, 18) - 0.45 * gauss(d, 165, 20) + 0.15 * gauss(d, 330, 60);
    if (d < m.dur) v += 0.1 * Math.sin(d / 55) * Math.sin((Math.PI * d) / m.dur);
  }
  return v;
}

function drawPulse(now, running) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(el.pulse.clientWidth * dpr);
  const h = Math.round(el.pulse.clientHeight * dpr);
  if (el.pulse.width !== w || el.pulse.height !== h) {
    el.pulse.width = w;
    el.pulse.height = h;
  }
  ctx.clearRect(0, 0, w, h);

  const base = h * 0.62;
  const amp = h * 0.5;
  ctx.beginPath();
  let lastY = base;
  for (let x = 0; x <= w; x += 2 * dpr) {
    const t = now - WINDOW_MS + (x / w) * WINDOW_MS;
    lastY = base - signal(t, running) * amp;
    x === 0 ? ctx.moveTo(x, lastY) : ctx.lineTo(x, lastY);
  }

  ctx.lineJoin = "round";
  if (running) {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.35, accent[1]);
    grad.addColorStop(1, accent[0]);
    ctx.strokeStyle = grad;
    // A wide faint stroke under the line fakes a glow; shadowBlur costs far more per frame.
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 7 * dpr;
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
  }
  ctx.lineWidth = 2 * dpr;
  ctx.stroke();

  if (running) {
    ctx.beginPath();
    ctx.arc(w - 3 * dpr, lastY, 3 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = accent[0];
    ctx.fill();
  }
}

function activityText(running, n) {
  if (!running) return n ? "Ready when you are" : "No scenario enabled";
  const rest = VAFK.restLeft();
  if (rest) return `Resting · ${rest}s`;
  // Everything was switched off mid-session: the bot idles until one is back on.
  if (!n && !VAFK.state.key) return "No scenario enabled";
  return VAFK.activity();
}

function render() {
  const running = !!VAFK.state?.running;
  const n = enabledCount();
  const rest = VAFK.restLeft();

  el.timer.textContent = VAFK.clock();
  el.activity.textContent = activityText(running, n);
  el.next.textContent = !running ? `${n} scenario${n === 1 ? "" : "s"} on` : rest ? `next in ${rest}s` : "moving now";

  const p = VAFK.progress();
  el.ring.classList.toggle("rest", p.kind === "rest");
  el.ring.style.strokeDashoffset = RING_C * (1 - p.value);
  el.ring.style.opacity = p.value > 0.002 ? 1 : 0; // hide the round-cap dot at 0%

  drawPulse(Date.now(), running);
}

// The window sits on top of the game while running, so the browser never throttles it:
// animate at ~30 fps only while running, and draw a single frame when anything changes while idle.
const FRAME_MS = 1000 / 30;
let looping = false;
let lastFrame = 0;

function loop(t) {
  if (!VAFK.state?.running) {
    looping = false;
    render();
    return;
  }
  if (t - lastFrame >= FRAME_MS - 1) {
    lastFrame = t;
    render();
  }
  requestAnimationFrame(loop);
}

function kick() {
  if (looping) return;
  looping = true;
  requestAnimationFrame(loop);
}

VAFK.onState(kick);
document.addEventListener("scenarios", kick);
kick();
