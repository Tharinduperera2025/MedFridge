// Door part of the History page (User 2): the door and power lane chart,
// and the list of door events and warnings.
import { hhmm } from "./helpers.js";
import { ML, MR, HATCH, xAxis } from "./charts.js";
import { atLabel } from "./charts.js";

// Two thin lanes under the other charts: door open (orange) and mains lost (purple)
export function laneChart(W, R, an) {
  const H = 98, pw = W - ML - MR, x = (m) => ML + (m / (1440 * R.k)) * pw;
  let s = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Door and mains power">' + HATCH + xAxis(R, x, 2, 70, H - 4);
  [["Door", 6, "var(--c-door)", an.doorEps], ["Mains", 40, "var(--c-power)", an.powerEps]].forEach(([name, y0, col, eps]) => {
    s += '<rect x="' + ML + '" y="' + y0 + '" width="' + pw + '" height="26" rx="4" fill="var(--line)" opacity=".7"/>';
    s += eps.map((e) => '<rect x="' + x(e.a) + '" y="' + y0 + '" width="' + Math.max(3, x(e.b) - x(e.a)) + '" height="26" rx="3" fill="' + col + '"/>').join("");
    s += '<text x="' + (ML - 6) + '" y="' + (y0 + 17) + '" text-anchor="end">' + name + "</text>";
  });
  return s + '<line class="cross" y1="2" y2="70" x1="-10" x2="-10"/></svg>';
}

// Door events for the list. A door open longer than the profile's limit is a red Warning,
// a short opening is a green Normal event.   Returns [{ a, w, html }]  (w = 1 for a warning)
export function doorRows(an, p, R, week) {
  const label = (e) => (week ? atLabel(R, e.a) : hhmm(e.a)) + " to " + hhmm(e.b % 1440);
  return an.doorEps.map((e) => {
    const long = e.b - e.a >= p.doorMin;
    return { a: e.a, w: long ? 1 : 0, html:
      '<div class="ev"><time>' + label(e) + "</time><div>" +
      (long ? "<strong>Door open for " + (e.b - e.a) + " min</strong><small>Longer than the " + p.doorMin + " min limit</small>" : "Door open for " + (e.b - e.a) + " min") +
      '</div><span class="tag ' + (long ? "bad" : "ok") + '">' + (long ? "Warning" : "Normal") + "</span></div>" };
  });
}
