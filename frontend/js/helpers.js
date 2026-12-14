// Small shared helpers (User 3)
export const $ = (id) => document.getElementById(id);

// People may type a username (e.g. "admin") or a full email.
// A username becomes username@coldguard.local behind the scenes.
export function toEmail(text) {
  const t = text.trim();
  return t.includes("@") ? t : t + "@coldguard.local";
}

// Keeps names typed by users from being read as HTML
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.floor(m % 60)).padStart(2, "0");
export const f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : "--");
export const dateOf = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d; };
export const fmtDate = (off) => dateOf(off).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

// Date and time inside the fridge's own time zone (for example Asia/Colombo).
// Returns the date key used in the database ("2026-12-14") and the minutes since midnight.
export function localParts(ms, tz) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const o = {};
  f.formatToParts(ms).forEach((p) => (o[p.type] = p.value));
  return { key: `${o.year}-${o.month}-${o.day}`, min: +o.hour * 60 + +o.minute + +o.second / 60 };
}
export const dateKeyFor = (off, tz) => localParts(Date.now() + off * 86400000, tz).key;
