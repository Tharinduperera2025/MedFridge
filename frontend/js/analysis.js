// Calculations on one day (or one week) of readings (User 1).
// A "day" object is: { T, H, D, P, n }
//   T = temperature, H = humidity, one value every 2 minutes (null = no reading)
//   D = door (1 = open), P = mains power (1 = on), n = number of readings
// Nothing in this file touches the screen or Firebase, so it is easy to test.

export const isNum = (v) => typeof v === "number" && Number.isFinite(v);
export const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export function median(a) {
  const s = [...a].sort((x, y) => x - y), k = s.length;
  return k ? (k % 2 ? s[(k - 1) / 2] : (s[k / 2 - 1] + s[k / 2]) / 2) : NaN;
}

// MKT (mean kinetic temperature): one number for the "heat stress" of a whole temperature history.
export function mkt(arr) {
  const v = arr.filter(isNum);
  if (!v.length) return NaN;
  const k = 10000; // activation energy / gas constant, the usual value
  return k / -Math.log(mean(v.map((t) => Math.exp(-k / (t + 273.15))))) - 273.15;
}

// Find stretches where test(i) is true. Returns [{a, b}] in minutes (a to b).
export function runs(n, test) {
  const out = []; let a = null;
  for (let i = 0; i < n; i++) {
    if (test(i)) { if (a === null) a = i; }
    else if (a !== null) { out.push({ a: a * 2, b: i * 2 }); a = null; }
  }
  if (a !== null) out.push({ a: a * 2, b: n * 2 });
  return out;
}

// Storage profile used when a unit has none yet
export const DEFAULT_PROFILE = { name: "Default (2 to 8 °C)", tMin: 2, tMax: 8, hMax: 65, margin: 1, doorMin: 5, critMin: 60, critDev: 2 };

export function analyse(day, p) {
  const T = day.T;
  const outOfRange = (i) => isNum(T[i]) && (T[i] < p.tMin || T[i] > p.tMax);

  const rangeEps = runs(day.n, outOfRange).map((e) => {
    const seg = T.slice(e.a / 2, e.b / 2).filter(isNum);
    const hi = Math.max(...seg), lo = Math.min(...seg);
    return { ...e, peak: hi - p.tMax > p.tMin - lo ? hi : lo };   // the reading furthest from the limits
  });
  const doorEps = runs(day.n, (i) => day.D[i] === 1);
  const powerEps = runs(day.n, (i) => day.P[i] === 0);
  const doorWarns = doorEps.filter((e) => e.b - e.a >= p.doorMin);   // door open longer than the limit

  // what was happening around each out-of-range period (power lost up to 2 h before, door up to 30 min before)
  const near = (e, w, list) => list.filter((x) => x.a < e.b && x.b > e.a - w);
  rangeEps.forEach((e) => { e.power = near(e, 120, powerEps); e.door = near(e, 30, doorEps); });

  const valid = T.filter(isNum);
  const inRange = valid.filter((v) => v >= p.tMin && v <= p.tMax).length;
  const closeToLimit = valid.filter((v) => v >= p.tMin && v <= p.tMax && (v < p.tMin + p.margin || v > p.tMax - p.margin)).length;
  const total = (list) => list.reduce((s, e) => s + (e.b - e.a), 0);

  return {
    rangeEps, doorEps, powerEps, doorWarns,
    min: valid.length ? Math.min(...valid) : NaN,
    max: valid.length ? Math.max(...valid) : NaN,
    avg: mean(valid), med: median(valid),
    inPct: valid.length ? (inRange / valid.length) * 100 : NaN,
    nearPct: valid.length ? (closeToLimit / valid.length) * 100 : 0,
    outMin: total(rangeEps), doorMin: total(doorEps), outage: total(powerEps), opens: doorEps.length,
    gapMin: (day.n - valid.length) * 2,
  };
}

// ----- risk level: 1 Low, 2 Moderate, 3 High, 4 Critical -----
export const RISK_NAMES = ["", "Low", "Moderate", "High", "Critical"];
export function riskOf(an, p) {
  // how far past a limit the worst reading went
  const dev = an.rangeEps.length ? Math.max(...an.rangeEps.map((e) => (e.peak > p.tMax ? e.peak - p.tMax : p.tMin - e.peak))) : 0;
  const why = []; let level = 1;
  if (an.outMin > 0) { level = 3; why.push("Out of range for " + an.outMin + " min, up to " + (Math.round(dev * 10) / 10) + " °C beyond the limit"); }
  if (an.outMin >= p.critMin || dev >= p.critDev) level = 4;
  if (an.outage > 0) { level = Math.max(level, 2); why.push("Power lost for " + an.outage + " min"); }
  if (an.doorWarns.length) { level = Math.max(level, 2); why.push(an.doorWarns.length + (an.doorWarns.length === 1 ? " door warning" : " door warnings")); }
  if (an.nearPct >= 10) { level = Math.max(level, 2); why.push(Math.round(an.nearPct) + " % of the time near a limit"); }
  return { level, name: RISK_NAMES[level], dev, warns: an.doorWarns.length, why };
}
