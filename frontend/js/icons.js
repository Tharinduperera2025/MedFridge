// The four animated icons on the dashboard (User 3).
// Each icon is an SVG. CSS (style.css) moves the parts: the liquid, the water, the door panel, the bolt.
import { $ } from "./helpers.js";
export { $ };

export const ICONS = {
  // thermometer: .t-fill is the liquid, stretched up and down
  temp: `<svg viewBox="0 0 40 80"><rect class="t-tube" x="14" y="6" width="12" height="56" rx="6"/>
    <rect class="t-fill" x="17" y="10" width="6" height="54"/><circle class="t-bulb" cx="20" cy="66" r="11"/></svg>`,
  // water drop: .h-level moves up and down, the two waves slide sideways
  hum: `<svg viewBox="0 0 60 80"><defs><clipPath id="CLIP"><path d="M30 4 C30 4 8 30 8 48 a22 22 0 0 0 44 0 C52 30 30 4 30 4Z"/></clipPath></defs>
    <g clip-path="url(#CLIP)"><g class="h-level"><path class="h-wave two" d="M-60 4 Q-45 -3 -30 4 T0 4 T30 4 T60 4 T90 4 T120 4 T150 4 V80 H-60Z"/>
    <path class="h-wave" d="M-60 4 Q-45 -3 -30 4 T0 4 T30 4 T60 4 T90 4 T120 4 T150 4 V80 H-60Z"/></g></g>
    <path class="h-drop" fill="none" d="M30 4 C30 4 8 30 8 48 a22 22 0 0 0 44 0 C52 30 30 4 30 4Z"/></svg>`,
  // door: .d-panel is squeezed when the door is open
  door: `<svg viewBox="0 0 60 80"><rect class="d-frame" x="8" y="6" width="44" height="68" rx="3"/>
    <rect class="d-panel" x="10" y="8" width="40" height="64" rx="2"/><circle class="d-knob" cx="44" cy="42" r="3"/></svg>`,
  // lightning bolt for mains power
  power: `<svg viewBox="0 0 60 80"><path class="p-bolt" d="M34 4 L12 46 H28 L24 76 L48 32 H32 Z"/></svg>`,
};

let clipCounter = 0;   // every drop needs its own clipPath id

// Animates a number from its old value to the new one
export function tween(el, to, digits, unit) {
  const from = parseFloat(el.dataset.v);
  el.dataset.v = to;
  if (isNaN(from) || from === to) { el.textContent = to.toFixed(digits) + unit; return; }
  const start = performance.now();
  (function step(now) {
    const k = Math.min((now - start) / 700, 1);
    el.textContent = (from + (to - from) * k).toFixed(digits) + unit;
    if (k < 1) requestAnimationFrame(step);
  })(start);
}

// One tile = icon + label + number
export function makeTile(key, label) {
  const t = document.createElement("div");
  t.className = "tile";
  t.innerHTML = ICONS[key].replace(/CLIP/g, "clip" + clipCounter++) + `<div><small class="muted">${label}</small><div class="num">--</div></div>`;
  return t;
}
