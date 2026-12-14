// Users page, admin only (User 3): create accounts and switch them on or off.
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { ref, set, update, onValue } from "firebase/database";
import { database, firebaseConfig } from "../firebase.js";
import { S } from "../state.js";
import { $, toEmail } from "../helpers.js";

let stop = null;

export function startUsers() {
  stopUsers();
  stop = onValue(ref(database, "users"), (snap) => drawList(snap.val() || {}), (err) => { console.error("Users:", err); $("u-msg").textContent = "Could not load users."; });
}
export function stopUsers() { if (stop) { stop(); stop = null; } }

// ----- create a new account -----
$("user-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("u-msg"), email = toEmail($("u-name").value);
  msg.textContent = "Creating...";
  // A second, separate connection is used so the admin stays signed in.
  const second = initializeApp(firebaseConfig, "second-" + Date.now());
  try {
    const cred = await createUserWithEmailAndPassword(getAuth(second), email, $("u-pass").value);
    await signOut(getAuth(second));
    await set(ref(database, `users/${cred.user.uid}`), { email, role: $("u-role").value, displayName: $("u-display").value.trim() || email, active: true, createdAt: Date.now() });
    msg.textContent = "Created " + email;
    $("user-form").reset();
  } catch (err) {
    msg.textContent = "Could not create the user: " + (err.code || err.message);
  } finally { deleteApp(second); }
});

// ----- list of users -----
function drawList(users) {
  const body = $("u-list"); body.innerHTML = "";
  for (const [uid, u] of Object.entries(users)) {
    const tr = document.createElement("tr");
    [u.displayName || "", u.email || "", u.role === "user" ? "viewer" : u.role || "", u.active ? "yes" : "no"].forEach((text) => { const td = document.createElement("td"); td.textContent = text; tr.append(td); });
    const td = document.createElement("td");
    if (uid !== S.uid) {                              // an admin cannot switch themselves off
      const b = document.createElement("button"); b.className = "ghost"; b.textContent = u.active ? "Switch off" : "Switch on";
      b.onclick = async () => { b.disabled = true; try { await update(ref(database, `users/${uid}`), { active: !u.active }); } catch (err) { $("u-msg").textContent = "Could not update: " + (err.code || err.message); } };
      td.append(b);
    }
    tr.append(td); body.append(tr);
  }
}
