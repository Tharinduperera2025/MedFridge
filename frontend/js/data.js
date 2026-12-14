// Reads and writes the Firebase Realtime Database (User 3).
// The pages never call Firebase directly: they call api.something(), which comes from here
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { ref, get, set, update, onValue } from "firebase/database";
import { database, firebaseConfig } from "./firebase.js";
import { S, api } from "./state.js";
import { DEFAULT_PROFILE } from "./analysis.js";
import { localParts, dateKeyFor, toEmail } from "./helpers.js";

const db = (path) => ref(database, path);
const num = (v, fallback) => (typeof v === "number" ? v : fallback);

// ----- storage profiles: database format <-> the simple format the pages use -----
function fromDb(raw) {
  const t = raw.temperature || {}, h = raw.humidity || {}, ex = raw.excursionAssessment || {};
  return {
    name: raw.name || "Profile",
    tMin: num(t.minimum, DEFAULT_PROFILE.tMin), tMax: num(t.maximum, DEFAULT_PROFILE.tMax),
    margin: num(t.warningMarginAboveMaximum, DEFAULT_PROFILE.margin),
    hMax: num(h.maximum, DEFAULT_PROFILE.hMax),
    doorMin: num(raw.doorOpenLimitMinutes, DEFAULT_PROFILE.doorMin),
    critMin: num(ex.durationLimitMinutes, DEFAULT_PROFILE.critMin),
    critDev: num(raw.criticalBeyondDegrees, DEFAULT_PROFILE.critDev),
  };
}
// One multi-path update writes only the fields that exist in the simple format
function toDbUpdates(id, p) {
  const b = `storageProfiles/profiles/${id}/`;
  return {
    [b + "name"]: p.name, [b + "configured"]: true, [b + "updatedAt"]: Date.now(),
    [b + "temperature/minimum"]: p.tMin, [b + "temperature/maximum"]: p.tMax,
    [b + "temperature/warningMarginBelowMinimum"]: p.margin, [b + "temperature/warningMarginAboveMaximum"]: p.margin,
    [b + "humidity/maximum"]: p.hMax,
    [b + "doorOpenLimitMinutes"]: p.doorMin, [b + "criticalBeyondDegrees"]: p.critDev,
    [b + "excursionAssessment/durationLimitMinutes"]: p.critMin,
  };
}

// ----- live subscriptions -----
api.onUnits = (cb) => onValue(db("devices"), (snap) => cb(snap.val() || {}), (e) => console.error("Units:", e));
api.onProfiles = (cb) =>
  onValue(db("storageProfiles"), (snap) => {
    const v = snap.val() || {}, out = {};
    for (const [id, raw] of Object.entries(v.profiles || {})) out[id] = fromDb(raw);
    cb(out, v.activeProfileId || "");
  }, (e) => console.error("Profiles:", e));
api.onAcks = (cb) => onValue(db("alerts/acknowledged"), (snap) => cb(snap.val() || {}), () => cb({}));

// ----- changes made by the admin -----
api.saveProfile = (id, p) => update(ref(database), toDbUpdates(id, p));
api.addProfile = async (name) => {
  const id = "profile" + Date.now().toString(36);
  await update(ref(database), toDbUpdates(id, { ...DEFAULT_PROFILE, name }));
  return id;
};
api.setUnitProfile = (uid, pid) => set(db(`devices/${uid}/profileId`), pid);
// Add a unit AND the login account its ESP32 will use (role "device").
// The device password is only sent to Firebase Auth. It is never saved in the database.
api.addUnit = async (id, name, deviceUser, devicePass) => {
  const email = toEmail(deviceUser);
  // A second, separate connection is used so the admin stays signed in.
  const second = initializeApp(firebaseConfig, "device-" + Date.now());
  let uid;
  try {
    const cred = await createUserWithEmailAndPassword(getAuth(second), email, devicePass);
    uid = cred.user.uid;
    await signOut(getAuth(second));
  } finally { deleteApp(second); }
  // One update writes both records:
  //  users/<device UID>  -> role "device" and unitId (the ESP32 reads its own unitId after login)
  //  devices/<unit id>   -> the fridge shown on the dashboard
  await update(ref(database), {
    [`users/${uid}`]: { email, role: "device", displayName: name + " (device)", active: true, unitId: id, createdAt: Date.now() },
    [`devices/${id}`]: { name, deviceUid: uid, timezone: "Asia/Colombo", status: "offline", lastSeen: 0, current: { doorStatus: "unknown", mains: true, updatedAt: 0 } },
  });
};
// Delete a unit and switch its device account off (old readings stay in the history nodes).
api.deleteUnit = async (id) => {
  const uid = (await get(db(`devices/${id}/deviceUid`))).val();
  const changes = { [`devices/${id}`]: null };
  if (uid) changes[`users/${uid}/active`] = false;
  await update(ref(database), changes);
};
api.ack = (key) => set(db(`alerts/acknowledged/${key}`), { by: S.uid, at: Date.now() });

// ----- one day of readings, turned into arrays with one value every 2 minutes -----
const tzOf = (uid) => (S.units[uid] && S.units[uid].timezone) || "Asia/Colombo";
api.dateKey = (uid, off) => dateKeyFor(off, tzOf(uid));

const cache = new Map();
api.loadDay = (uid, off) => {
  const key = uid + "|" + off, hit = cache.get(key);
  if (hit && (off < 0 || Date.now() - hit.t < 60000)) return hit.p;   // old days never change; today is refreshed each minute
  const p = readDay(uid, off);
  cache.set(key, { t: Date.now(), p });
  return p;
};

async function readDay(uid, off) {
  const tz = tzOf(uid), dk = dateKeyFor(off, tz);
  const n = off === 0 ? Math.floor(localParts(Date.now(), tz).min / 2) + 1 : 720;
  const [sens, door, power] = await Promise.all(
    ["sensorHistory", "doorEvents", "powerEvents"].map(async (node) => (await get(db(`${node}/${uid}/${dk}`))).val() || {})
  );
  const T = Array(n).fill(null), H = Array(n).fill(null), D = Array(n).fill(0), P = Array(n).fill(1);

  // readings are stored under the minute of the day, for example sensorHistory/fridge01/2026-12-14/690
  for (const [minute, r] of Object.entries(sens)) {
    const i = Math.round(Number(minute) / 2);
    if (r && !r.sample && i >= 0 && i < n) { T[i] = num(r.temperature, null); H[i] = num(r.humidity, null); }
  }
  // a door "open" event starts a stretch, the next "closed" event ends it (same idea for mains power)
  const stretches = (events, startsWhen) => {
    const list = Object.values(events).filter((e) => e && !e.sample && e.at).sort((x, y) => x.at - y.at);
    const out = []; let start = null;
    for (const e of list) {
      const m = localParts(e.at, tz).min, begins = startsWhen(e);
      if (begins && start === null) start = m;
      if (!begins && start !== null) { out.push([start, m]); start = null; }
    }
    if (start !== null) out.push([start, n * 2]);     // still open / still lost
    return out;
  };
  const mark = (arr, spans, v) => spans.forEach(([a, b]) => { for (let i = Math.floor(a / 2); i < Math.min(n, Math.ceil(b / 2)); i++) arr[i] = v; });
  mark(D, stretches(door, (e) => e.state === "open"), 1);
  mark(P, stretches(power, (e) => e.mains === false), 0);
  return { T, H, D, P, n };
}
