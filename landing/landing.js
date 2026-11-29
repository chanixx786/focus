import { applyDownload } from "./download.js";
import { mountFaces, setLiveFace } from "./orbi.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const sceneOff = new URLSearchParams(location.search).get("scene") === "off";

const COPY = {
  focus: { time: "18:42", mode: "Focus", session: "Session 2 of 4", caption: "Focusing. The visor narrows and the pupils sit low." },
  break: { time: "03:47", mode: "Short break", session: "Stretch & breathe", caption: "Break. The eyes curve up." },
  paused: { time: "18:42", mode: "Paused", session: "Tap to resume", caption: "Paused. The eyes close to a line." },
  done: { time: "00:00", mode: "Done", session: "Session 2 of 4", caption: "Done. The visor opens wide." },
};

const pill = document.getElementById("pill");
const stage = document.getElementById("stage");
const frame = document.getElementById("screen-frame");
const snapReadout = document.getElementById("snap-readout");
const themeButton = document.getElementById("theme");
const orbiRoot = document.getElementById("orbi-stage");
const caption = document.getElementById("orbi-caption");

let stateName = "focus";
let sceneApi = null;
let corner = "bottom-right";

function reduced() {
  return reduceMotion.matches;
}

function themeName() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function applyTheme(theme, { persist = true } = {}) {
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "light" ? "#FFFFFF" : "#1E1E1E";
  if (themeButton) {
    const next = theme === "light" ? "dark" : "light";
    themeButton.textContent = next === "light" ? "Light" : "Dark";
    themeButton.setAttribute("aria-label", `Switch to ${next} theme`);
    themeButton.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  }
  if (persist) {
    try { localStorage.setItem("focus-landing-theme", theme); } catch { /* ignore */ }
  }
  const nextState = theme === "light" ? "break" : "focus";
  const input = document.querySelector(`input[name="orbi"][value="${nextState}"]`);
  if (input) input.checked = true;
  renderState(nextState);
}

function renderState(name) {
  stateName = COPY[name] ? name : "focus";
  const copy = COPY[stateName];
  pill.dataset.state = stateName;
  pill.querySelector(".pill-time").textContent = copy.time;
  pill.querySelector(".pill-mode").textContent = copy.mode;
  pill.querySelector(".pill-session").textContent = copy.session;
  setLiveFace(document, stateName);
  if (caption) caption.textContent = copy.caption;
  const label = `Orbi widget sample, ${copy.mode}, ${copy.time}. Drag to move it, or press an arrow key to send it to a corner.`;
  pill.setAttribute("aria-label", label);
  sceneApi?.setAppearance(stateName, themeName());
}

function readMotion() {
  const style = getComputedStyle(document.documentElement);
  const num = (token) => parseFloat(style.getPropertyValue(token));
  return {
    moveDamping: num("--focus-motion-move-damping") || 1,
    moveResponse: (num("--focus-motion-move-response") || 400) / 1000,
    flingDamping: num("--focus-motion-fling-damping") || 0.8,
    flingResponse: (num("--focus-motion-fling-response") || 400) / 1000,
  };
}

function createSpring(value) {
  return {
    value,
    target: value,
    velocity: 0,
    damping: 1,
    response: 0.4,
    step(dt) {
      const omega = (2 * Math.PI) / this.response;
      const k = omega * omega;
      const c = 2 * this.damping * omega;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let i = 0; i < steps; i += 1) {
        const a = -k * (this.value - this.target) - c * this.velocity;
        this.velocity += a * h;
        this.value += this.velocity * h;
      }
      if (Math.abs(this.value - this.target) < 0.08 && Math.abs(this.velocity) < 0.8) {
        this.value = this.target;
        this.velocity = 0;
        return true;
      }
      return false;
    },
  };
}

const springX = createSpring(0);
const springY = createSpring(0);
let loopId = 0;
let dragging = false;

function paintPill() {
  pill.style.transform = `translate3d(${springX.value}px, ${springY.value}px, 0)`;
}

function ensureLoop() {
  if (loopId) return;
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const xSettled = springX.step(dt);
    const ySettled = springY.step(dt);
    paintPill();
    if (dragging || !xSettled || !ySettled) loopId = requestAnimationFrame(tick);
    else loopId = 0;
  };
  loopId = requestAnimationFrame(tick);
}

function bounds() {
  const stageRect = stage.getBoundingClientRect();
  const pillRect = pill.getBoundingClientRect();
  const margin = 12;
  return {
    width: stageRect.width,
    height: stageRect.height,
    pillWidth: pillRect.width,
    pillHeight: pillRect.height,
    margin,
  };
}

function cornerPoint(name) {
  const box = bounds();
  const xMax = Math.max(box.margin, box.width - box.pillWidth - box.margin);
  const yMax = Math.max(box.margin, box.height - box.pillHeight - box.margin);
  const table = {
    "top-left": [box.margin, box.margin],
    "top-right": [xMax, box.margin],
    "bottom-left": [box.margin, yMax],
    "bottom-right": [xMax, yMax],
  };
  return table[name] || table["bottom-right"];
}

function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function resist(value, min, max, dimension) {
  if (value < min) return min - rubberband(min - value, dimension);
  if (value > max) return max + rubberband(value - max, dimension);
  return value;
}

function project(velocity, deceleration = 0.998) {
  return (velocity / 1000) * deceleration / (1 - deceleration);
}

function nearestCorner(x, y) {
  let best = "bottom-right";
  let bestDist = Infinity;
  for (const name of ["top-left", "top-right", "bottom-left", "bottom-right"]) {
    const [cx, cy] = cornerPoint(name);
    const dist = (cx - x) ** 2 + (cy - y) ** 2;
    if (dist < bestDist) {
      best = name;
      bestDist = dist;
    }
  }
  return best;
}

function setReadout(name) {
  corner = name;
  if (snapReadout) snapReadout.textContent = `Snapped · ${name}`;
}

function place(x, y) {
  springX.value = springX.target = x;
  springY.value = springY.target = y;
  springX.velocity = 0;
  springY.velocity = 0;
  paintPill();
}

function moveTo(name, velocity) {
  const [x, y] = cornerPoint(name);
  setReadout(name);
  if (reduced()) {
    pill.classList.add("is-fading");
    place(x, y);
    requestAnimationFrame(() => pill.classList.remove("is-fading"));
    return;
  }
  const motion = readMotion();
  const speed = velocity ? Math.hypot(velocity[0], velocity[1]) : 0;
  const flick = speed > 80;
  springX.damping = springY.damping = flick ? motion.flingDamping : motion.moveDamping;
  springX.response = springY.response = flick ? motion.flingResponse : motion.moveResponse;
  springX.target = x;
  springY.target = y;
  if (velocity) {
    springX.velocity = velocity[0];
    springY.velocity = velocity[1];
  }
  ensureLoop();
}

function engage() {
  const stageRect = stage.getBoundingClientRect();
  const pillRect = pill.getBoundingClientRect();
  const x = pillRect.left - stageRect.left;
  const y = pillRect.top - stageRect.top;
  pill.classList.add("is-engaged");
  place(x, y);
  setReadout("bottom-right");
}

const history = [];
let grab = null;

pill.addEventListener("pointerdown", (event) => {
  if (event.button != null && event.button !== 0) return;
  const stageRect = stage.getBoundingClientRect();
  const pillRect = pill.getBoundingClientRect();
  grab = {
    id: event.pointerId,
    dx: event.clientX - pillRect.left,
    dy: event.clientY - pillRect.top,
    originX: event.clientX,
    originY: event.clientY,
    stageLeft: stageRect.left,
    stageTop: stageRect.top,
    moved: false,
    hysteresis: event.pointerType === "touch" ? 10 : 4,
  };
  history.length = 0;
  history.push({ x: springX.value, y: springY.value, t: event.timeStamp });
  try { pill.setPointerCapture(event.pointerId); } catch { /* pointer still tracks while inside */ }
});

pill.addEventListener("pointermove", (event) => {
  if (!grab || event.pointerId !== grab.id) return;
  if (!grab.moved) {
    const travel = Math.hypot(event.clientX - grab.originX, event.clientY - grab.originY);
    if (travel < grab.hysteresis) return;
    grab.moved = true;
    dragging = true;
    pill.classList.add("is-dragging");
  }
  const box = bounds();
  const rawX = event.clientX - grab.stageLeft - grab.dx;
  const rawY = event.clientY - grab.stageTop - grab.dy;
  const x = resist(rawX, box.margin, box.width - box.pillWidth - box.margin, box.width);
  const y = resist(rawY, box.margin, box.height - box.pillHeight - box.margin, box.height);
  place(x, y);
  history.push({ x, y, t: event.timeStamp });
  if (history.length > 8) history.shift();
});

function endDrag(event) {
  if (!grab || event.pointerId !== grab.id) return;
  const moved = grab.moved;
  grab = null;
  dragging = false;
  pill.classList.remove("is-dragging");
  if (!moved) return;
  const now = event.timeStamp;
  const recent = history.filter((point) => now - point.t <= 100);
  let velocity = [0, 0];
  if (recent.length >= 2 && now - history[history.length - 1].t <= 80) {
    const a = recent[0];
    const b = recent[recent.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt > 0) velocity = [(b.x - a.x) / dt, (b.y - a.y) / dt];
  }
  const projectedX = springX.value + project(velocity[0]);
  const projectedY = springY.value + project(velocity[1]);
  moveTo(nearestCorner(projectedX, projectedY), velocity);
}

pill.addEventListener("pointerup", endDrag);
pill.addEventListener("pointercancel", endDrag);

pill.addEventListener("keydown", (event) => {
  const dirs = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  if (!dirs[event.key] && event.key !== "Home" && event.key !== "End") return;
  event.preventDefault();
  const [vertical, horizontal] = corner.split("-");
  let nextV = vertical;
  let nextH = horizontal;
  if (event.key === "ArrowLeft") nextH = "left";
  if (event.key === "ArrowRight") nextH = "right";
  if (event.key === "ArrowUp") nextV = "top";
  if (event.key === "ArrowDown") nextV = "bottom";
  if (event.key === "Home") { nextV = "top"; nextH = "left"; }
  if (event.key === "End") { nextV = "bottom"; nextH = "right"; }
  moveTo(`${nextV}-${nextH}`, null);
});

window.addEventListener("resize", () => {
  if (!pill.classList.contains("is-engaged")) return;
  const [x, y] = cornerPoint(corner);
  place(x, y);
});

function parallax(event) {
  if (reduced() || dragging) return;
  const rect = frame.getBoundingClientRect();
  const nx = (event.clientX - rect.left) / rect.width - 0.5;
  const ny = (event.clientY - rect.top) / rect.height - 0.5;
  frame.querySelectorAll("img").forEach((img) => {
    img.style.transform = `scale(1.035) translate3d(${(-nx * 10).toFixed(2)}px, ${(-ny * 6).toFixed(2)}px, 0)`;
  });
}
stage.addEventListener("pointermove", parallax);
stage.addEventListener("pointerleave", () => {
  frame.querySelectorAll("img").forEach((img) => {
    img.style.transform = reduced() ? "none" : "scale(1.035)";
  });
});

const SOUNDS = [
  ["rain", "rain"],
  ["window", "rain-on-window"],
  ["thunder", "thunderstorm"],
  ["forest", "forest"],
  ["waves", "ocean-waves"],
  ["fire", "fireplace"],
];

function canOgg() {
  return new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== "";
}
const soundExt = canOgg() ? "ogg" : "mp3";
const players = new Map();

function masterGain() {
  const master = document.getElementById("master");
  return master ? Number(master.value) / 100 : 1;
}

function paintRange(input) {
  const min = Number(input.min) || 0;
  const max = Number(input.max) || 100;
  const pct = ((Number(input.value) - min) / (max - min)) * 100;
  input.style.setProperty("--p", `${pct}%`);
}

function volumeFor(id) {
  const slider = document.querySelector(`[data-volume="${id}"]`);
  return slider ? (Number(slider.value) / 100) * masterGain() : masterGain();
}

function syncVolumes() {
  players.forEach((audio, id) => {
    audio.volume = volumeFor(id);
  });
}

document.querySelectorAll('input[type="range"]').forEach((input) => {
  paintRange(input);
  input.addEventListener("input", () => {
    paintRange(input);
    const pct = input.parentElement?.querySelector(".mix-pct");
    if (pct) pct.textContent = input.value;
    syncVolumes();
  });
});

document.querySelectorAll(".play").forEach((button) => {
  button.addEventListener("click", async () => {
    const id = button.getAttribute("data-play");
    const file = SOUNDS.find(([key]) => key === id)?.[1];
    if (!file) return;
    let audio = players.get(id);
    if (!audio) {
      audio = new Audio(`../design-system/sounds/${file}.${soundExt}`);
      audio.loop = true;
      audio.preload = "none";
      players.set(id, audio);
    }
    if (!audio.paused) {
      audio.pause();
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", button.getAttribute("data-play-label"));
      return;
    }
    audio.volume = volumeFor(id);
    try {
      await audio.play();
      button.setAttribute("aria-pressed", "true");
      button.setAttribute("aria-label", button.getAttribute("data-pause-label"));
    } catch {
      button.setAttribute("aria-pressed", "false");
    }
  });
});

const reel = document.getElementById("reel");
function scrollReel(direction) {
  if (!reel) return;
  const slide = reel.querySelector(".slide");
  if (!slide) return;
  const styles = getComputedStyle(reel);
  const gap = parseFloat(styles.columnGap || styles.gap) || 24;
  reel.scrollBy({
    left: direction * (slide.getBoundingClientRect().width + gap),
    behavior: reduced() ? "auto" : "smooth",
  });
}
document.getElementById("reel-prev")?.addEventListener("click", () => scrollReel(-1));
document.getElementById("reel-next")?.addEventListener("click", () => scrollReel(1));

const menuButton = document.getElementById("menu");
const siteNav = document.getElementById("site-nav");
function setMenu(open) {
  if (!menuButton || !siteNav) return;
  menuButton.setAttribute("aria-expanded", open ? "true" : "false");
  siteNav.classList.toggle("is-open", open);
}
menuButton?.addEventListener("click", () => {
  setMenu(menuButton.getAttribute("aria-expanded") !== "true");
});
siteNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenu(false));
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenu(false);
});

document.querySelectorAll('input[name="orbi"]').forEach((input) => {
  input.addEventListener("change", () => {
    if (input.checked) renderState(input.value);
  });
});

themeButton?.addEventListener("click", () => {
  applyTheme(themeName() === "light" ? "dark" : "light");
});

let storedTheme = null;
try { storedTheme = localStorage.getItem("focus-landing-theme"); } catch { /* ignore */ }
applyTheme(storedTheme === "light" ? "light" : "dark", { persist: false });
applyDownload(document);
mountFaces(document, stateName);

async function bootScene() {
  if (reduced() || sceneOff) {
    if (orbiRoot) orbiRoot.dataset.scene = "static";
    return;
  }
  const probe = document.createElement("canvas");
  const gl = probe.getContext("webgl2") || probe.getContext("webgl");
  if (!gl) {
    if (orbiRoot) orbiRoot.dataset.scene = "static";
    return;
  }
  try {
    const { mountScene } = await import("./scene.js");
    sceneApi = await mountScene(orbiRoot, { state: stateName, ink: themeName() });
    if (sceneApi) await sceneApi.setAppearance(stateName, themeName());
    else if (orbiRoot) orbiRoot.dataset.scene = "static";
  } catch {
    if (orbiRoot) orbiRoot.dataset.scene = "static";
  }
}

const sceneObserver = new IntersectionObserver((entries) => {
  if (entries.some((entry) => entry.isIntersecting)) {
    sceneObserver.disconnect();
    bootScene();
  }
}, { rootMargin: "600px" });
if (orbiRoot) sceneObserver.observe(orbiRoot);

function markReady() {
  engage();
  document.documentElement.dataset.ready = "true";
}

markReady();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(markReady);
reduceMotion.addEventListener("change", () => {
  frame.querySelectorAll("img").forEach((img) => {
    img.style.transform = reduced() ? "none" : "scale(1.035)";
  });
});
