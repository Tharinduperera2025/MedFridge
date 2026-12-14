// Shared state for the whole website (User 3).
// S = what is selected right now. api = where data comes from:
// data.js fills it with Firebase functions.
export const S = {
  role: "user",       // "admin" or "user"
  uid: null,
  page: "dashboard",
  unit: null,         // unit shown on the History page
  range: "day",       // day | week | month
  off: 0,             // 0 = today, -1 = yesterday ...
  aUnit: "all",
  aType: "all",
  units: {},          // latest units from the database
  profiles: {},       // latest storage profiles
  acks: {},           // acknowledged alerts
};
export const api = {};
