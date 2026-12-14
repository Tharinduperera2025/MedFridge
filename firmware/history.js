// History page: day, week and month (User 1).
// Day and week show the same three charts (temperature, humidity, door + power) and the same
// risk level, so a week is simply seven days on one time axis.
import { S, api } from "../state.js";
import { $, esc, f1, hhmm, dateOf, fmtDate } from "../helpers.js";
import { analyse, riskOf, mkt, mean, RISK_NAMES } from "../analysis.js";
import { buildRange, lineChart, ticksFor, bindCrosshair, atLabel } from "../charts.js";
import { laneChart, doorRows } from "../door.js";
import { profileOf } from "./dashboard.js";

const stat = (label, value, cls) => '<div class="stat ' + (cls || "") + '"><small>' + label + "</small><b>" + value + "</b></div>";

// "Power lost 11:30 to 13:10 · Door open 12:48 to 12:50" for an out-of-range period
function causeText(e) {
  const bits = [];
  e.power.forEach((x) => bits.push("Power lost " + hhmm(x.a % 1440) + " to " + hhmm(x.b % 1440)));
  e.door.forEach((x) => bits.push("Door open " + hhmm(x.a % 1440) + " to " + hhmm(x.b % 1440)));
  return bits.length ? bits.join(" · ") : "No door or power event nearby. Check the compressor.";
}

// The risk box at the top: level, 4-step bar, reasons, and what to do
function riskCard(rk, label) {
  const segs = RISK_NAMES.slice(1).map((n, i) => '<span class="seg-r r' + (i + 1) + (i + 1 <= rk.level ? " on" : "") + '"></span>').join("");
  const names = RISK_NAMES.slice(1).map((n, i) => "<span" + (i + 1 === rk.level ? ' class="cur"' : "") + ">" + n + "</span>").join("");
  const action = rk.level === 4 ? '<p class="risk-action">Please inspect the medicines in this unit before they are used.</p>' : rk.level === 3 ? '<p class="risk-action soft">Review this excursion against the storage instructions.</p>' : "";
  return '<div class="card risk"><div class="risk-top"><div><small class="muted">RISK LEVEL' + (label ? " · " + esc(label) : "") + '</small><b class="rk r' + rk.level + '">' + rk.name + '</b></div><div class="risk-bar"><div class="risk-segs">' + segs + '</div><div class="risk-names">' + names + "</div></div></div>" +
    '<p class="risk-why">' + (rk.why.length ? esc(rk.why.join(" · ")) : "Inside the limits all the time, with no warnings.") + "</p>" + action + "</div>";
}

let token = 0;                      // lets a newer render replace an older one that is still loading
async function loadRange(uid, offs) { return Promise.all(offs.map((o) => api.loadDay(uid, o))); }

async function renderRange() {
  const my = ++token, uid = S.unit, p = profileOf(uid), week = S.range === "week";
  const offs = week ? [...Array(7)].map((_, i) => S.off - 6 + i) : [S.off];
  $("h-body").innerHTML = '<p class="muted">Loading...</p>';
  const days = await loadRange(uid, offs);
  if (my !== token) return;

  const R = buildRange(days, offs), an = analyse(R, p);
  const daily = days.map((d, i) => { const a = analyse(d, p); return { o: offs[i], a, rk: riskOf(a, p) }; });
  const worst = daily.reduce((m, d) => (d.rk.level > m.rk.level ? d : m));
  const W = Math.max(300, $("h-body").clientWidth - 40);
  const nums = (arr) => arr.filter((v) => typeof v === "number");
  const hi = Math.max(p.tMax + 2, an.max + 0.5 || 0), lo = Math.min(p.tMin - 2, an.min - 0.5 || 0);
  const hh = Math.max(...nums(R.H), p.hMax) + 5, hl = Math.min(...nums(R.H), p.hMax) - 5;
  const warns = an.rangeEps.length + an.powerEps.length + an.doorWarns.length;

  let html = riskCard(worst.rk, week ? "worst day " + fmtDate(worst.o) : "");
  html += '<div class="stats">' + stat("Median", f1(an.med) + " °C") + stat("Average", f1(an.avg) + " °C") +
    stat("Heat stress (MKT)", f1(mkt(R.T)) + " °C", mkt(R.T) > p.tMax ? "bad" : "") +
    stat("Time in range", Number.isFinite(an.inPct) ? Math.round(an.inPct) + " %" : "--", an.inPct < 95 ? "bad" : "good") +
    stat("Door opens", an.opens + " (" + an.doorMin + " min)") + stat("Power lost", an.outage + " min", an.outage ? "bad" : "") + "</div>";
  if (an.gapMin > 10) html += '<p class="hint">No readings for ' + an.gapMin + " min in this period.</p>";

  html += '<div class="card"><div id="readout" class="readout"></div><div class="charts" id="charts">' +
    '<div class="chart-title"><i style="background:var(--c-temp)"></i>Temperature (°C)</div>' + lineChart(W, R, { h: 175, lo, hi, yt: ticksFor(lo, hi), v: R.T, color: "var(--c-temp)", band: [p.tMin, p.tMax], power: an.powerEps, aria: "Temperature" }) +
    '<div class="chart-title"><i style="background:var(--c-hum)"></i>Humidity (%RH)</div>' + lineChart(W, R, { h: 125, lo: hl, hi: hh, yt: ticksFor(hl, hh), v: R.H, color: "var(--c-hum)", power: an.powerEps, aria: "Humidity" }) +
    '<div class="chart-title"><i style="background:var(--c-door)"></i>Door and mains power</div>' + laneChart(W, R, an) + "</div>" +
    '<div class="legend"><span><i class="safe"></i>Safe range</span><span><i style="background:var(--bad)"></i>Out of range</span><span><i style="background:var(--c-door)"></i>Door open</span><span><i class="hatch"></i>Power lost</span></div></div>';

  // events and warnings: normal events are green, warnings are red
  const label = (e) => (week ? atLabel(R, e.a) : hhmm(e.a)) + " to " + hhmm(e.b % 1440);
  const evs = [...doorRows(an, p, R, week)];
  an.rangeEps.forEach((e) => evs.push({ a: e.a, w: 1, html: '<div class="ev"><time>' + label(e) + '</time><div><strong>Out of range for ' + (e.b - e.a) + " min</strong> (peak " + f1(e.peak) + " °C)<small>" + causeText(e) + '</small></div><span class="tag bad">Warning</span></div>' }));
  an.powerEps.forEach((e) => evs.push({ a: e.a, w: 1, html: '<div class="ev"><time>' + label(e) + '</time><div><strong>Mains power lost for ' + (e.b - e.a) + ' min</strong></div><span class="tag bad">Warning</span></div>' }));
  evs.sort((x, y) => x.a - y.a);
  html += '<div class="card"><h2>Events and warnings · ' + warns + (warns === 1 ? " warning" : " warnings") + ", " + (evs.length - warns) + ' normal</h2><div class="events">' +
    (evs.length ? evs.map((e) => e.html).join("") : '<p class="muted" style="margin:0">Nothing happened in this period.</p>') + "</div></div>";

  if (week) {   // day-by-day numbers, with a button on each day that opens it
    const rows = [["Risk", (d) => '<span class="tag r' + d.rk.level + '">' + d.rk.name + "</span>"], ["Median °C", (d) => f1(d.a.med)], ["Average °C", (d) => f1(d.a.avg)], ["Highest °C", (d) => f1(d.a.max)],
      ["Time in range", (d) => (Number.isFinite(d.a.inPct) ? Math.round(d.a.inPct) + " %" : "--")], ["Door opens", (d) => d.a.opens], ["Power lost (min)", (d) => d.a.outage], ["Out of range (min)", (d) => d.a.outMin]];
    html += '<div class="card"><h2>Day by day</h2><div class="wk"><table><thead><tr><th></th>' +
      daily.map((d) => '<th><button class="linkbtn" data-o="' + d.o + '">' + dateOf(d.o).toLocaleDateString(undefined, { weekday: "short", day: "numeric" }) + "</button></th>").join("") + "</tr></thead><tbody>" +
      rows.map(([n, f]) => "<tr><td>" + n + "</td>" + daily.map((d) => "<td>" + f(d) + "</td>").join("") + "</tr>").join("") + '</tbody></table></div><p class="hint">Click a day to open it.</p></div>';
  }
  $("h-body").innerHTML = html;
  bindCrosshair($("charts"), R, p);
  $("h-body").querySelectorAll(".linkbtn").forEach((b) => (b.onclick = () => { S.range = "day"; S.off = +b.dataset.o; renderHistory(); }));
}

async function renderMonth() {
  const my = ++token, uid = S.unit, p = profileOf(uid), offs = [...Array(30)].map((_, i) => S.off - 29 + i);
  $("h-body").innerHTML = '<p class="muted">Loading 30 days...</p>';
  const raw = await loadRange(uid, offs);
  if (my !== token) return;
  const days = raw.map((d, i) => { const a = analyse(d, p); return { o: offs[i], a, rk: riskOf(a, p) }; });
  const lead = (dateOf(offs[0]).getDay() + 6) % 7;          // weeks start on Monday
  let cells = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => '<div class="dow">' + d + "</div>").join("") + '<div class="cell blank"></div>'.repeat(lead);
  days.forEach((d, i) => { cells += '<button class="cell c' + d.rk.level + '" data-i="' + i + '"><b>' + dateOf(d.o).getDate() + "</b><span>" + d.rk.name + "</span></button>"; });
  const low = days.filter((d) => d.rk.level === 1).length, bad = days.filter((d) => d.rk.level >= 3).length;
  $("h-body").innerHTML = '<div class="stats">' + stat("Low-risk days", low + " of 30", low > 25 ? "good" : "") + stat("High or critical days", bad, bad ? "bad" : "good") +
    stat("Door warnings", days.reduce((a, d) => a + d.rk.warns, 0)) + stat("Power lost", days.reduce((a, d) => a + d.a.outage, 0) + " min") +
    stat("Heat stress (MKT)", f1(mkt(raw.flatMap((d) => d.T))) + " °C") + "</div>" +
    '<div class="card"><h2>Monthly performance</h2><div class="heat">' + cells + '</div><div class="legend"><span><i class="k1"></i>Low</span><span><i class="k2"></i>Moderate</span><span><i class="k3"></i>High</span><span><i class="k4"></i>Critical</span></div><p class="hint">Each day shows its risk level. Click a day to open it.</p></div>';
  $("h-body").querySelectorAll(".cell[data-i]").forEach((c) => (c.onclick = () => { S.range = "day"; S.off = offs[+c.dataset.i]; renderHistory(); }));
}

export function renderHistory() {
  if (!Object.keys(S.units).length) { $("h-body").innerHTML = '<p class="muted">No units yet. The admin can add one on the Dashboard.</p>'; return; }
  if (!S.units[S.unit]) S.unit = Object.keys(S.units)[0];
  fillSelect($("h-unit"), S.unit);
  $("h-range").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.r === S.range));
  $("h-label").textContent = (S.range === "day" ? "" : S.range === "week" ? "Week to " : "30 days to ") + (S.off === 0 ? "Today" : fmtDate(S.off));
  $("h-next").disabled = S.off >= 0;
  (S.range === "month" ? renderMonth : renderRange)().catch((e) => { console.error(e); $("h-body").innerHTML = '<p class="error">Could not load the history.</p>'; });
}
function fillSelect(sel, value) {
  const ids = Object.keys(S.units);
  if (sel.options.length !== ids.length || ids.some((id, i) => sel.options[i].value !== id)) { sel.innerHTML = ""; ids.forEach((id) => sel.add(new Option(S.units[id].name || id, id))); }
  sel.value = value;
}

$("h-unit").onchange = (e) => { S.unit = e.target.value; renderHistory(); };
$("h-range").onclick = (e) => { const r = e.target.dataset && e.target.dataset.r; if (r) { S.range = r; renderHistory(); } };
const step = () => (S.range === "day" ? 1 : S.range === "week" ? 7 : 30);
$("h-prev").onclick = () => { S.off = Math.max(-60, S.off - step()); renderHistory(); };
$("h-next").onclick = () => { S.off = Math.min(0, S.off + step()); renderHistory(); };
// redraw the charts when the window width changes
let lastW = 0;
new ResizeObserver(() => { const w = $("h-body").clientWidth; if (S.page === "history" && S.range !== "month" && w && Math.abs(w - lastW) > 40) { lastW = w; renderHistory(); } }).observe($("h-body"));
export function openUnitDay(uid) { S.unit = uid; S.range = "day"; S.off = 0; }
