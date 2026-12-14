// ColdGuard website - main file (User 3).
// Handles login, who may see what, and switching between pages.
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from "firebase/auth";
import { ref, get } from "firebase/database";
import { auth, database } from "./firebase.js";
import { S, api } from "./state.js";
import { $, toEmail } from "./helpers.js";
import "./data.js";                                   // fills api with the Firebase functions
import { drawUnits, clearDashboard } from "./pages/dashboard.js";
import { renderHistory, openUnitDay } from "./pages/history.js";
import { renderAlerts } from "./pages/alerts.js";
import { renderLimits } from "./pages/limits.js";
import { startUsers, stopUsers } from "./pages/users.js";
import { startBanner, stopBanner, refreshBanner } from "./banner.js";

const PAGES = ["dashboard", "history", "alerts", "limits", "users"];
const ADMIN_PAGES = ["limits", "users"];
let stops = [];                                       // functions that stop the live listeners

// ----- login form -----
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submit = $("login-form").querySelector("button[type='submit']");
  $("login-error").textContent = "";
  submit.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, toEmail($("login-name").value), $("login-pass").value);
  } catch (err) {
    if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(err.code)) $("login-error").textContent = "Wrong username or password.";
    else if (err.code === "auth/too-many-requests") $("login-error").textContent = "Too many attempts. Try again later.";
    else { $("login-error").textContent = "Could not sign in. Check your connection and try again."; console.error(err); }
  } finally { submit.disabled = false; }
});
$("logout").addEventListener("click", async () => {
  try { await signOut(auth); } catch (err) { console.error("Could not sign out:", err); }
});

// ----- pages -----
function show(page) {
  if (!PAGES.includes(page) || (ADMIN_PAGES.includes(page) && S.role !== "admin")) page = "dashboard";
  S.page = page;
  PAGES.forEach((p) => ($("page-" + p).hidden = p !== page));
  $("nav").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  if (location.hash !== "#" + page) history.replaceState(null, "", "#" + page);
  if (page === "dashboard") drawUnits();
  if (page === "history") renderHistory();
  if (page === "alerts") renderAlerts();
  if (page === "limits") renderLimits();
}
$("nav").onclick = (e) => { const p = e.target.dataset && e.target.dataset.page; if (p) show(p); };
window.addEventListener("hashchange", () => { if (!$("app").hidden) show(location.hash.slice(1)); });
const openHistory = (uid) => { openUnitDay(uid); show("history"); };

// ----- start and stop the app after login / logout -----
function enterApp(role, name) {
  S.role = role; 
  $("login-view").hidden = true; $("app").hidden = false;
  document.querySelectorAll(".admin-only").forEach((el) => (el.hidden = role !== "admin"));
  $("who").textContent = name;
  // live data: units, storage profiles and acknowledgements. Each page redraws when they change.
  stops.push(api.onUnits((u) => { S.units = u; if (!S.unit || !u[S.unit]) S.unit = Object.keys(u)[0] || null; redraw(); }));
  stops.push(api.onProfiles((p) => { S.profiles = p; redraw(); }));
  stops.push(api.onAcks((a) => { S.acks = a; refreshBanner(openHistory); if (S.page === "alerts") renderAlerts(); }));
  if (role === "admin") startUsers();
  startBanner(openHistory);
  show(PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : "dashboard");
}
function redraw() {
  if (S.page === "dashboard") drawUnits();
  if (S.page === "limits") renderLimits();
}
function leaveApp() {
  stops.forEach((f) => f && f()); stops = [];
  stopUsers(); stopBanner(); clearDashboard();
  S.units = {}; S.profiles = {}; S.acks = {}; S.uid = null;
  $("login-view").hidden = false; $("app").hidden = true;
}

// ----- who is logged in? -----
onAuthStateChanged(auth, async (user) => {
  leaveApp();
  if (!user) return;
  // Look up this account in users/<UID> to see its role and whether it is active
  let record = null;
  try { record = (await get(ref(database, `users/${user.uid}`))).val(); } catch (err) { console.error(err); }
  if (record && record.role === "device") {
    $("login-error").textContent = "This account is for the monitoring device only.";
    await signOut(auth);
    return;
  }
  if (!record || record.active !== true) {
    $("login-error").textContent = "This account has no access. Ask the administrator.";
    await signOut(auth);
    return;
  }
  S.uid = user.uid;
  enterApp(record.role === "admin" ? "admin" : "user", record.displayName || user.email);
});
