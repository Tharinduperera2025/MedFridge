// Limits page, admin only (User 3): storage profiles, and which profile each unit uses.
import { S, api } from "../state.js";
import { $ } from "../helpers.js";

const FIELDS = ["tMin", "tMax", "hMax", "margin", "doorMin", "critMin", "critDev"];

export function renderLimits() {
  const pl = $("p-list"), ul = $("pu-list");
  pl.innerHTML = ""; ul.innerHTML = "";
  Object.entries(S.profiles).forEach(([id, p]) => {
    const tr = document.createElement("tr"), name = document.createElement("td");
    name.textContent = p.name; tr.append(name);
    FIELDS.forEach((f) => {
      const td = document.createElement("td"), inp = document.createElement("input");
      inp.type = "number"; inp.step = "0.5"; inp.className = "num-in"; inp.value = p[f]; inp.setAttribute("aria-label", p.name + " " + f);
      inp.onchange = async () => {                        // saved as soon as the number is changed
        const v = parseFloat(inp.value);
        if (isNaN(v)) { inp.value = p[f]; return; }
        try { await api.saveProfile(id, { ...p, [f]: v }); $("p-msg").textContent = "Saved."; }
        catch (e) { $("p-msg").textContent = "Could not save: " + (e.code || e.message); }
      };
      td.append(inp); tr.append(td);
    });
    pl.append(tr);
  });
  Object.entries(S.units).forEach(([uid, u]) => {
    const tr = document.createElement("tr"), a = document.createElement("td"), b = document.createElement("td"), sel = document.createElement("select");
    a.textContent = u.name || uid;
    Object.entries(S.profiles).forEach(([id, p]) => sel.add(new Option(p.name + " (" + p.tMin + " to " + p.tMax + " °C)", id)));
    sel.value = u.profileId in S.profiles ? u.profileId : Object.keys(S.profiles)[0] || "";
    sel.onchange = () => api.setUnitProfile(uid, sel.value);
    b.append(sel); tr.append(a, b); ul.append(tr);
  });
}

$("p-add").onclick = async () => {
  const name = $("p-name").value.trim();
  if (!name) { $("p-msg").textContent = "Type a name for the new profile."; return; }
  try { await api.addProfile(name); $("p-name").value = ""; $("p-msg").textContent = "Profile added. Set its limits in the table."; }
  catch (e) { $("p-msg").textContent = "Could not add: " + (e.code || e.message); }
};
