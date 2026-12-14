// Alerts page (User 3): built from the last 7 days of readings, with the same calculations as History.
// "Acknowledge" is saved in the database (alerts/acknowledged) so every user sees it.
import { S, api } from "../state.js";
import { $, esc, f1, hhmm, fmtDate } from "../helpers.js";
import { analyse } from "../analysis.js";
import { profileOf } from "./dashboard.js";

async function buildAlerts() {
  const list = [];
  for (const uid of Object.keys(S.units)) {
    const p = profileOf(uid);
    for (let off = 0; off >= -6; off--) {
      const an = analyse(await api.loadDay(uid, off), p), dk = api.dateKey(uid, off);
      const add = (a, type, sev, title, sub) => list.push({ uid, off, a, type, sev, title, sub, key: `${uid}_${dk}_${Math.round(a)}_${type}` });
      an.rangeEps.forEach((e) => add(e.a, "range", "Critical", "Out of range for " + (e.b - e.a) + " min (peak " + f1(e.peak) + " °C)",
        [...e.power.map((x) => "Power lost " + hhmm(x.a) + " to " + hhmm(x.b)), ...e.door.map((x) => "Door open " + hhmm(x.a) + " to " + hhmm(x.b))].join(" · ") || "No door or power event nearby. Check the compressor."));
      an.doorWarns.forEach((e) => add(e.a, "door", "Warning", "Door open for " + (e.b - e.a) + " min", "Limit is " + p.doorMin + " min"));
      an.powerEps.forEach((e) => add(e.a, "power", "Warning", "Mains power lost for " + (e.b - e.a) + " min", "From " + hhmm(e.a) + " to " + hhmm(e.b)));
    }
  }
  return list.sort((x, y) => y.off - x.off || y.a - x.a);
}

export async function renderAlerts() {
  const box = $("a-list");
  box.innerHTML = '<p class="muted" style="margin:0">Loading...</p>';
  fillFilters();
  let all;
  try { all = (await buildAlerts()).filter((a) => (S.aUnit === "all" || a.uid === S.aUnit) && (S.aType === "all" || a.type === S.aType)); }
  catch (e) { console.error(e); box.innerHTML = '<p class="error">Could not load the alerts.</p>'; return; }
  box.innerHTML = all.length ? all.map((a) => {
    const done = !!S.acks[a.key];
    return '<div class="alert-row ' + (done ? "done" : "") + '"><span class="tag ' + (a.sev === "Critical" ? "bad" : "warn") + '">' + a.sev + "</span><div><strong>" + esc(a.title) + "</strong><small>" +
      esc(S.units[a.uid].name || a.uid) + " · " + (a.off === 0 ? "Today" : fmtDate(a.off)) + " " + hhmm(a.a) + " · " + esc(a.sub) + "</small></div>" +
      (S.role === "admin" ? '<button class="ghost" data-k="' + a.key + '"' + (done ? " disabled" : "") + ">" + (done ? "Acknowledged" : "Acknowledge") + "</button>" : done ? "<span class=\"muted\">Acknowledged</span>" : "<span></span>") + "</div>";
  }).join("") : '<p class="muted" style="margin:0">No alerts for this filter in the last 7 days.</p>';
  box.querySelectorAll("button[data-k]").forEach((b) => (b.onclick = async () => { b.disabled = true; await api.ack(b.dataset.k); }));
}

function fillFilters() {
  const sel = $("a-unit"); sel.innerHTML = ""; sel.add(new Option("All units", "all"));
  Object.entries(S.units).forEach(([id, u]) => sel.add(new Option(u.name || id, id)));
  sel.value = S.units[S.aUnit] ? S.aUnit : "all"; S.aUnit = sel.value;
}
$("a-unit").onchange = (e) => { S.aUnit = e.target.value; renderAlerts(); };
$("a-type").onchange = (e) => { S.aType = e.target.value; renderAlerts(); };
