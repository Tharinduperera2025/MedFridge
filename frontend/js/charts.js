// Temperature and humidity charts, drawn as SVG (User 1).
// The same code draws one day (hours on the bottom) or a week (days on the bottom).
import { $, dateOf, hhmm, f1 } from "./helpers.js";
import { isNum } from "./analysis.js";

export const ML = 40, MR = 10;      // space left and right of the plot

// Joins several days of readings into one set of arrays: { T, H, D, P, n, k, offs }
export function buildRange(days, offs) {
  const R = { T: [], H: [], D: [], P: [], k: offs.length, offs };
  days.forEach((d) => { for (let i = 0; i < d.n; i++) { R.T.push(d.T[i]); R.H.push(d.H[i]); R.D.push(d.D[i]); R.P.push(d.P[i]); } });
  R.n = R.T.length;
  return R;
}

export function ticksFor(lo, hi) {
  const span = hi - lo, step = [1, 2, 5, 10, 20, 50].find((q) => span / q <= 5) || 100;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
  return out;
}

// Pattern used for "power lost" on every chart
export const HATCH = '<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="var(--c-power)" opacity=".35"/></pattern></defs>';
export const powerBands = (eps, x, y0, h) =>
  eps.map((e) => '<rect fill="url(#hatch)" x="' + x(e.a) + '" y="' + y0 + '" width="' + Math.max(2, x(e.b) - x(e.a)) + '" height="' + h + '"/>').join("");

// Grid lines and time labels. One day: every 3 hours. A week: one label per day.
export function xAxis(R, x, y1, y2, labelY) {
  let s = "";
  if (R.k === 1) {
    for (let h = 0; h < 24; h += 3) s += '<line class="gl" x1="' + x(h * 60) + '" x2="' + x(h * 60) + '" y1="' + y1 + '" y2="' + y2 + '"/><text x="' + x(h * 60) + '" y="' + labelY + '" text-anchor="middle">' + String(h).padStart(2, "0") + ":00</text>";
  } else {
    for (let d = 0; d <= R.k; d++) s += '<line class="gl" x1="' + x(d * 1440) + '" x2="' + x(d * 1440) + '" y1="' + y1 + '" y2="' + y2 + '"/>';
    for (let d = 0; d < R.k; d++) s += '<text x="' + x(d * 1440 + 720) + '" y="' + labelY + '" text-anchor="middle">' + dateOf(R.offs[d]).toLocaleDateString(undefined, { weekday: "short", day: "numeric" }) + "</text>";
  }
  return s;
}

// One line chart. o = { h, lo, hi, yt, v, color, band, power, aria }
//   band  = safe range, drawn green; parts of the line outside it turn red
//   power = periods of lost power, drawn as hatching
export function lineChart(W, R, o) {
  const H = o.h, pw = W - ML - MR, ph = H - 8 - 22, span = 1440 * R.k;
  const x = (m) => ML + (m / span) * pw;
  const y = (v) => 8 + ph - ((v - o.lo) / (o.hi - o.lo)) * ph;
  let s = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + o.aria + '">' + HATCH;
  o.yt.forEach((v) => { s += '<line class="gl" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (ML - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + "</text>"; });
  s += xAxis(R, x, 8, 8 + ph, H - 4);
  if (o.band) s += '<rect x="' + ML + '" y="' + y(o.band[1]) + '" width="' + pw + '" height="' + Math.max(0, y(o.band[0]) - y(o.band[1])) + '" fill="var(--good-soft)" opacity=".9"/>';
  s += powerBands(o.power, x, 8, ph);

  // the line. A missing reading (null) leaves a gap instead of a false line.
  const step = R.n > 2000 ? 3 : 1;
  let d = "", pen = false;
  for (let i = 0; i < R.n; i += step) {
    if (!isNum(o.v[i])) { pen = false; continue; }
    d += (pen ? "L" : "M") + x(i * 2).toFixed(1) + "," + y(o.v[i]).toFixed(1);
    pen = true;
  }
  s += '<path d="' + d + '" fill="none" stroke="' + o.color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  if (o.band) {
    const id = "c" + Math.random().toString(36).slice(2, 7);
    s += '<clipPath id="' + id + '"><rect x="' + ML + '" y="0" width="' + pw + '" height="' + y(o.band[1]) + '"/><rect x="' + ML + '" y="' + y(o.band[0]) + '" width="' + pw + '" height="' + H + '"/></clipPath>';
    s += '<path clip-path="url(#' + id + ')" d="' + d + '" fill="none" stroke="var(--bad)" stroke-width="2.4" stroke-linejoin="round"/>';
    s += '<text class="lbl" x="' + (ML + 6) + '" y="' + (y(o.band[1]) - 4) + '" text-anchor="start">Safe ' + o.band[0] + " to " + o.band[1] + "</text>";
  }
  return s + '<line class="axis" x1="' + ML + '" x2="' + (W - MR) + '" y1="' + (8 + ph) + '" y2="' + (8 + ph) + '"/><line class="cross" y1="4" y2="' + (8 + ph) + '" x1="-10" x2="-10"/></svg>';
}

// "Mon 14 13:30" for a week, "13:30" for a day
export const atLabel = (R, m) =>
  (R.k > 1 ? dateOf(R.offs[Math.min(R.k - 1, Math.floor(m / 1440))]).toLocaleDateString(undefined, { weekday: "short", day: "numeric" }) + " " : "") + hhmm(m % 1440);

// One vertical line across all charts and a readout of every value at that moment
export function bindCrosshair(box, R, p) {
  const svgs = [...box.querySelectorAll("svg.chart")], ro = $("readout");
  const idle = () => {
    svgs.forEach((sv) => (sv.querySelector(".cross").style.visibility = "hidden"));
    ro.textContent = "Move over a chart to compare door, humidity and temperature at the same time.";
  };
  idle();
  box.onpointermove = (ev) => {
    const r = svgs[0].getBoundingClientRect(), pw = r.width - ML - MR, frac = (ev.clientX - r.left - ML) / pw;
    if (frac < 0 || frac > 1) return idle();
    const i = Math.max(0, Math.min(R.n - 1, Math.round((frac * 1440 * R.k) / 2)));
    const px = ML + ((i * 2) / (1440 * R.k)) * pw;
    svgs.forEach((sv) => {
      const c = sv.querySelector(".cross"), scale = sv.viewBox.baseVal.width / r.width;
      c.style.visibility = "visible"; c.setAttribute("x1", px * scale); c.setAttribute("x2", px * scale);
    });
    const t = R.T[i], out = isNum(t) && (t < p.tMin || t > p.tMax);
    ro.innerHTML = "<b>" + atLabel(R, i * 2) + "</b><span>Temperature <b" + (out ? ' style="color:var(--bad)"' : "") + ">" + (isNum(t) ? f1(t) + " °C" : "no reading") + "</b></span><span>Humidity <b>" + (isNum(R.H[i]) ? R.H[i] + " %" : "no reading") + "</b></span><span>Door <b>" + (R.D[i] ? "Open" : "Closed") + "</b></span><span>Mains <b>" + (R.P[i] ? "On" : "Lost") + "</b></span>";
  };
  box.onpointerleave = idle;
}
