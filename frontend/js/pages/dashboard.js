// Dashboard: one card per unit with animated icons (User 3).
//  - everyone logged in sees every unit, live
//  - the admin also sees the "Add unit" form and a Delete button on each unit
import { S, api } from "../state.js";
import { $, makeTile, tween } from "../icons.js";
import { DEFAULT_PROFILE } from "../analysis.js";

// The storage profile of a unit (or the default one if it has none yet)
export function profileOf(uid) {
  const u = S.units[uid] || {};
  return S.profiles[u.profileId] || Object.values(S.profiles)[0] || DEFAULT_PROFILE;
}

const STALE_MS = 6 * 60 * 1000;     // no reading for 6 minutes = 3 missed readings = "No data"
const cards = {};                   // unit id -> the elements of its card

export function drawUnits() {
  const ids = Object.keys(S.units);
  $("unit-note").textContent = ids.length ? "" : "No units yet.";
  for (const id of Object.keys(cards)) if (!S.units[id]) { cards[id].card.remove(); delete cards[id]; }
  for (const id of ids) { if (!cards[id]) cards[id] = createCard(); updateCard(cards[id], id); }
  $("unit-form").hidden = S.role !== "admin";
}

function createCard() {
  const card = document.createElement("div"); card.className = "card unit";
  const head = document.createElement("div"); head.className = "unit-head";
  const title = document.createElement("h2"), pill = document.createElement("span"), delSlot = document.createElement("span");
  pill.className = "pill"; head.append(title, pill, delSlot);
  const sub = document.createElement("p"); sub.className = "muted profile-line";
  const grid = document.createElement("div"); grid.className = "unit-values";
  const temp = makeTile("temp", "Temperature"), hum = makeTile("hum", "Humidity"), door = makeTile("door", "Door"), power = makeTile("power", "Mains power");
  grid.append(temp, hum, door, power);
  const note = document.createElement("p"); note.className = "muted";
  card.append(head, sub, grid, note);
  $("unit-list").append(card);
  return { card, title, pill, sub, delSlot, temp, hum, door, power, note };
}

function updateCard(c, uid) {
  const u = S.units[uid], p = profileOf(uid), cur = u.current || {};
  const stale = !cur.updatedAt || Date.now() - cur.updatedAt > STALE_MS;
  c.title.textContent = u.name || uid;                                   // textContent keeps typed names safe
  c.sub.textContent = p.name + " · " + p.tMin + " to " + p.tMax + " °C";
  c.delSlot.innerHTML = "";
  if (S.role === "admin") c.delSlot.append(deleteButton(uid));

  // temperature: number, liquid height, and In range / Near limit / Out of range
  const t = cur.temperature, tNum = c.temp.querySelector(".num");
  if (!stale && typeof t === "number") {
    tween(tNum, t, 1, " °C");
    const lo = p.tMin - 6, hi = p.tMax + 6;
    c.temp.querySelector(".t-fill").style.transform = "scaleY(" + Math.max(0.05, Math.min(1, (t - lo) / (hi - lo))) + ")";
    const out = t < p.tMin || t > p.tMax, near = !out && (t < p.tMin + p.margin || t > p.tMax - p.margin);
    c.temp.classList.toggle("bad", out);
    c.pill.textContent = out ? "Out of range" : near ? "Near limit" : "In range";
    c.pill.className = "pill " + (out ? "bad" : near ? "warn" : "good");
  } else { tNum.textContent = "--"; c.temp.classList.remove("bad"); c.pill.textContent = "No data"; c.pill.className = "pill"; }

  // humidity: number and water level (0 to 100 %)
  const h = cur.humidity, hNum = c.hum.querySelector(".num");
  if (!stale && typeof h === "number") { tween(hNum, h, 0, " %"); c.hum.querySelector(".h-level").style.transform = "translateY(" + (66 - 0.6 * Math.max(0, Math.min(100, h))) + "px)"; }
  else { hNum.textContent = "--"; c.hum.querySelector(".h-level").style.transform = "translateY(80px)"; }

  // door and mains power
  const open = !stale && cur.doorStatus === "open";
  c.door.querySelector(".num").textContent = stale || !cur.doorStatus ? "--" : cur.doorStatus.toUpperCase();
  c.door.classList.toggle("open", open);
  c.power.querySelector(".num").textContent = stale ? "--" : cur.mains === true ? "ON" : cur.mains === false ? "LOST" : "--";
  c.power.classList.toggle("lost", !stale && cur.mains === false);

  c.note.textContent = !cur.updatedAt ? "No data received yet." : stale ? "No reading for " + Math.round((Date.now() - cur.updatedAt) / 60000) + " min. Check the unit." : "Last update: " + new Date(cur.updatedAt).toLocaleTimeString();
}

// Two clicks to delete (Delete, then Sure?) so a unit is not removed by accident
function deleteButton(id) {
  const b = document.createElement("button"); b.className = "ghost"; b.textContent = "Delete"; let armed = false;
  b.onclick = async () => {
    if (!armed) { armed = true; b.textContent = "Sure?"; setTimeout(() => { armed = false; b.textContent = "Delete"; }, 3000); return; }
    b.disabled = true;
    try { await api.deleteUnit(id); } catch (e) { b.disabled = false; $("unit-msg").textContent = "Could not delete: " + (e.code || e.message); }
  };
  return b;
}

// ----- add a unit (admin) -----
$("unit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("unit-msg"), id = $("unit-id").value.trim().toLowerCase();
  // The id is a database key and goes into the ESP32 code: letters, numbers, - and _ only.
  if (!/^[a-z0-9_-]+$/.test(id)) { msg.textContent = "Unit ID: use only letters, numbers, - and _ (example: fridge04)."; return; }
  if (S.units[id]) { msg.textContent = "That ID already exists."; return; }
  const devUser = $("unit-user").value.trim().toLowerCase(), devPass = $("unit-pass").value;
  if (!/^[a-z0-9._-]{3,}$/.test(devUser)) { msg.textContent = "Device username: 3+ letters, numbers, . - or _ (example: fridge02-device)."; return; }
  if (devPass.length < 6) { msg.textContent = "Device password needs at least 6 characters."; return; }
  msg.textContent = "Adding...";
  try {
    await api.addUnit(id, $("unit-name").value.trim() || id, devUser, devPass);
    msg.textContent = "Added " + id + ". Put the device username and password in that fridge's ESP32.";
    $("unit-form").reset();
  } catch (err) {
    msg.textContent = err.code === "auth/email-already-in-use" ? "That device username is already taken." : "Could not add the unit: " + (err.code || err.message);
  }
});

export function clearDashboard() { for (const id of Object.keys(cards)) { cards[id].card.remove(); delete cards[id]; } }
