// Validates and cleans a COT report before it reaches the database.
const GROUPS = ['pm', 'sd', 'mm', 'or', 'nr'];
const CORE = ['mm', 'sd', 'nr'];
const WITH_SPREAD = ['sd', 'mm', 'or'];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

// keep only finite numbers, nested at most two levels (used for trader counts, concentration, changes)
function cleanNums(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!/^[a-z0-9]{1,8}$/i.test(k)) continue;
    if (isNum(v)) out[k] = v;
    else if (depth < 2) {
      const n = cleanNums(v, depth + 1);
      if (n) out[k] = n;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function validateReport(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError(400, 'Body must be an object.');
  if (typeof b.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) {
    throw new HttpError(400, 'date must look like 2026-12-01.');
  }
  const doc = { date: b.date };
  for (const k of GROUPS) {
    const g = b[k];
    if (g == null) {
      if (CORE.includes(k)) throw new HttpError(400, `Positions for "${k}" are required.`);
      continue;
    }
    const o = {};
    for (const f of WITH_SPREAD.includes(k) ? ['l', 's', 'sp'] : ['l', 's']) {
      if (g[f] == null) continue;
      if (!isNum(g[f]) || g[f] < 0) throw new HttpError(400, `${k}.${f} must be a number of zero or more.`);
      o[f] = g[f];
    }
    if (o.l == null || o.s == null) throw new HttpError(400, `${k} needs both longs and shorts.`);
    doc[k] = o;
  }
  if (b.oi != null) {
    if (!isNum(b.oi) || b.oi < 0) throw new HttpError(400, 'oi must be a number of zero or more.');
    doc.oi = b.oi;
  }
  for (const k of ['tr', 'conc', 'chg']) {
    const c = cleanNums(b[k]);
    if (c) doc[k] = c;
  }
  if (typeof b.notes === 'string' && b.notes.trim()) doc.notes = b.notes.trim().slice(0, 200);
  doc.sample = b.sample === true;
  return doc;
}

module.exports = { validateReport, HttpError };
