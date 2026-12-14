// Red banner shown to everyone when a unit is in a CRITICAL situation today (User 3).
// It tells people to inspect the medicines. The admin can confirm that they have been inspected.
import { S, api } from "./state.js";
import { $, esc } from "./helpers.js";
import { analyse, riskOf } from "./analysis.js";
import { profileOf } from "./pages/dashboard.js";

let timer = null;
export async function refreshBanner(openHistory) {
  const items = [];
  for (const uid of Object.keys(S.units)) {
    try {
      const day = await api.loadDay(uid, 0), p = profileOf(uid), rk = riskOf(analyse(day, p), p);
      const key = `inspect_${uid}_${api.dateKey(uid, 0)}`;
      if (rk.level === 4 && !S.acks[key]) items.push({ uid, key, why: rk.why[0] || "Critical risk today" });
    } catch (e) { console.error("Banner:", e); }
  }
  const box = $("alert-banner");
  box.hidden = !items.length;
  box.innerHTML = items.map((it) =>
    '<div class="cb-row"><div><strong>Critical: ' + esc(S.units[it.uid].name || it.uid) + '</strong> · please inspect the medicines.<small>' + esc(it.why) + '</small></div><div class="cb-btns">' +
    '<button class="ghost" data-open="' + it.uid + '">Open day</button>' +
    (S.role === "admin" ? '<button data-ok="' + it.key + '">Medicines inspected</button>' : "") + "</div></div>").join("");
  box.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openHistory(b.dataset.open)));
  box.querySelectorAll("[data-ok]").forEach((b) => (b.onclick = async () => { b.disabled = true; await api.ack(b.dataset.ok); refreshBanner(openHistory); }));
}
export function startBanner(openHistory) {
  stopBanner();
  refreshBanner(openHistory);
  timer = setInterval(() => refreshBanner(openHistory), 120000);   // check again every 2 minutes
}
export function stopBanner() { if (timer) clearInterval(timer); timer = null; $("alert-banner").hidden = true; }
