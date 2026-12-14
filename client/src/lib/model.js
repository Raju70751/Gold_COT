// Pure data logic: no React, no DOM. Shared by the UI and covered by test/model.test.js.

/* ---------- trader groups ---------- */
export const G = [
  { k: 'mm', name: 'Managed Money', v: '--mm', sp: true, core: true },
  { k: 'sd', name: 'Swap Dealers', v: '--sd', sp: true, core: true },
  { k: 'nr', name: 'Non-Reportables', v: '--nr', sp: false, core: true },
  { k: 'pm', name: 'Producer/Merchant', v: '--pm', sp: false, core: false },
  { k: 'or', name: 'Other Reportables', v: '--or', sp: true, core: false },
];
export const gname = (k) => G.find((g) => g.k === k).name;
export const fieldsOf = (g) => (g.sp ? ['l', 's', 'sp'] : ['l', 's']);
export const FLAB = { l: 'Longs', s: 'Shorts', sp: 'Spreading' };

// Column order of the numbers in the CFTC text report (after open interest)
export const POS_ORDER = [['pm', 'l'], ['pm', 's'], ['sd', 'l'], ['sd', 's'], ['sd', 'sp'], ['mm', 'l'], ['mm', 's'], ['mm', 'sp'], ['or', 'l'], ['or', 's'], ['or', 'sp'], ['nr', 'l'], ['nr', 's']];
export const TRD_ORDER = POS_ORDER.slice(0, 11);
export const CONC = [
  ['g4l', 'Gross, 4 or less, long'], ['g4s', 'Gross, 4 or less, short'], ['g8l', 'Gross, 8 or less, long'], ['g8s', 'Gross, 8 or less, short'],
  ['n4l', 'Net, 4 or less, long'], ['n4s', 'Net, 4 or less, short'], ['n8l', 'Net, 8 or less, long'], ['n8s', 'Net, 8 or less, short'],
];
export const pid = (k, f) => `p-${k}-${f}`;
export const tid = (k, f) => `t-${k}-${f}`;
export const did = (k, f) => `d-${k}-${f}`;

/* ---------- small helpers ---------- */
export const fmt = (n) => (n == null || Number.isNaN(n) ? '–' : Number(n).toLocaleString('en-US'));
export const sgn = (n) => (n == null ? '–' : (n > 0 ? '+' : '') + fmt(n));
export const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const hasPair = (r, k) => !!(r && r[k] && r[k].l != null && r[k].s != null);
export const net = (r, k) => (hasPair(r, k) ? r[k].l - r[k].s : null);
export const sh = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
};
// Most recent Tuesday: the COT "as of" date
export const lastTue = (now = new Date()) => {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - 2 + 7) % 7));
  return d.toISOString().slice(0, 10);
};

export const longSide = (r) => G.reduce((t, g) => t + (r[g.k] ? (r[g.k].l || 0) + (r[g.k].sp || 0) : 0), 0);
export const shortSide = (r) => G.reduce((t, g) => t + (r[g.k] ? (r[g.k].s || 0) + (r[g.k].sp || 0) : 0), 0);

// weekly change: the report's own "changes" row if stored, else the difference from the prior stored week
export function chg(rows, i, k, f) {
  const r = rows[i], p = rows[i - 1];
  if (r.chg && r.chg[k] && r.chg[k][f] != null) return r.chg[k][f];
  if (p && r[k] && p[k] && r[k][f] != null && p[k][f] != null) return r[k][f] - p[k][f];
  return null;
}
export function oiChg(rows, i) {
  const r = rows[i], p = rows[i - 1];
  if (r.chg && r.chg.oi != null) return r.chg.oi;
  return p && r.oi != null && p.oi != null ? r.oi - p.oi : null;
}
export function netChg(rows, i, k) {
  const a = chg(rows, i, k, 'l'), b = chg(rows, i, k, 's');
  return a != null && b != null ? a - b : null;
}

/* ---------- reading a pasted CFTC text report ---------- */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const rowNums = (line) => (line.replace(/^\s*(All|Old|Other)\s*:?/i, '').match(/-?\d[\d,]*\.?\d*/g) || []).map((s) => Number(s.replace(/,/g, '')));

export function parseReport(text) {
  const lines = text.split(/\r?\n/);
  const dm = text.match(/Futures Only,\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/i);
  if (!dm || MONTHS.indexOf(dm[1].toLowerCase()) < 0) throw new Error('Could not find the report date. Paste the text from the top of the report.');
  const date = `${dm[3]}-${String(MONTHS.indexOf(dm[1].toLowerCase()) + 1).padStart(2, '0')}-${dm[2].padStart(2, '0')}`;
  const alls = lines.filter((l) => /^\s*All\s*:/i.test(l)).map(rowNums);
  const pos = alls.find((a) => a.length >= 14);
  if (!pos) throw new Error('Could not find the "All" positions row. Paste the whole report including the All / Old / Other lines.');
  const trd = alls.find((a) => a.length === 12), conc = alls.find((a) => a.length === 8);
  let ch = null;
  const ci = lines.findIndex((l) => /Changes in Commitments/i.test(l));
  if (ci >= 0) for (let j = ci + 1; j < Math.min(lines.length, ci + 6); j++) { const n = rowNums(lines[j]); if (n.length >= 14) { ch = n; break; } }
  const doc = { date, sample: false, oi: pos[0] };
  POS_ORDER.forEach(([k, f], i) => { (doc[k] = doc[k] || {})[f] = pos[i + 1]; });
  if (ch) { doc.chg = { oi: ch[0] }; POS_ORDER.forEach(([k, f], i) => { (doc.chg[k] = doc.chg[k] || {})[f] = ch[i + 1]; }); }
  if (trd) { doc.tr = { total: trd[0] }; TRD_ORDER.forEach(([k, f], i) => { (doc.tr[k] = doc.tr[k] || {})[f] = trd[i + 1]; }); }
  if (conc) { doc.conc = {}; CONC.forEach(([k], i) => { doc.conc[k] = conc[i]; }); }
  return doc;
}

/* integrity checks: the numbers must add up the way the CFTC table does */
export function check(doc) {
  const p = [];
  ['mm', 'sd', 'nr'].forEach((k) => { if (!hasPair(doc, k)) p.push(`${gname(k)} is missing.`); });
  const full = POS_ORDER.every(([k, f]) => doc[k] && doc[k][f] != null);
  if (!full) p.push('Some positions are missing or unreadable.');
  if (doc.oi == null) p.push('Open interest is missing.');
  if (full && doc.oi != null) {
    if (longSide(doc) !== doc.oi) p.push(`Long-side total ${fmt(longSide(doc))} does not equal open interest ${fmt(doc.oi)}.`);
    if (shortSide(doc) !== doc.oi) p.push(`Short-side total ${fmt(shortSide(doc))} does not equal open interest ${fmt(doc.oi)}.`);
  }
  const c = doc.chg;
  if (c && c.oi != null && POS_ORDER.every(([k, f]) => c[k] && c[k][f] != null)) {
    const cl = G.reduce((t, g) => t + (c[g.k] ? (c[g.k].l || 0) + (c[g.k].sp || 0) : 0), 0);
    const cs = G.reduce((t, g) => t + (c[g.k] ? (c[g.k].s || 0) + (c[g.k].sp || 0) : 0), 0);
    if (cl !== c.oi || cs !== c.oi) p.push('The weekly changes do not add up to the change in open interest.');
  }
  return p;
}

// Turns the JSON that the screenshot reader returns into a report document
export function docFromAI(o) {
  if (!o || typeof o !== 'object') throw new Error('Could not read numbers from that screenshot. Try a clearer crop, or paste the text.');
  if (typeof o.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.date)) throw new Error('Could not read the report date from the screenshot. Include the header line, or paste the text.');
  const n = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const doc = { date: o.date, sample: false };
  if (n(o.oi) != null) doc.oi = o.oi;
  const each = (arr, order, fn) => (Array.isArray(arr) ? arr : []).slice(0, order.length).forEach((v, i) => { if (n(v) != null) fn(order[i], v); });
  each(o.positions, POS_ORDER, ([k, f], v) => { (doc[k] = doc[k] || {})[f] = v; });
  if (Array.isArray(o.changes) || n(o.changes_oi) != null) {
    doc.chg = {}; if (n(o.changes_oi) != null) doc.chg.oi = o.changes_oi;
    each(o.changes, POS_ORDER, ([k, f], v) => { (doc.chg[k] = doc.chg[k] || {})[f] = v; });
  }
  if (Array.isArray(o.traders) || n(o.traders_total) != null) {
    doc.tr = {}; if (n(o.traders_total) != null) doc.tr.total = o.traders_total;
    each(o.traders, TRD_ORDER, ([k, f], v) => { (doc.tr[k] = doc.tr[k] || {})[f] = v; });
  }
  if (Array.isArray(o.concentration)) {
    doc.conc = {}; each(o.concentration, CONC, ([k], v) => { doc.conc[k] = v; });
  }
  return doc;
}

/* ---------- form <-> document ---------- */
// The form keeps every input as a string in one flat object, keyed by input id.
export const emptyForm = () => ({ date: lastTue() });

export function docToForm(doc) {
  const v = { date: doc.date, oi: doc.oi ?? '', notes: doc.notes || '' };
  G.forEach((g) => fieldsOf(g).forEach((f) => { v[pid(g.k, f)] = doc[g.k]?.[f] ?? ''; }));
  v['d-oi'] = doc.chg?.oi ?? '';
  POS_ORDER.forEach(([k, f]) => { v[did(k, f)] = doc.chg?.[k]?.[f] ?? ''; });
  v['t-total'] = doc.tr?.total ?? '';
  TRD_ORDER.forEach(([k, f]) => { v[tid(k, f)] = doc.tr?.[k]?.[f] ?? ''; });
  CONC.forEach(([k]) => { v['c-' + k] = doc.conc?.[k] ?? ''; });
  return v;
}

export function formToDoc(v) {
  const num = (id) => (v[id] === '' || v[id] == null ? null : Number(v[id]));
  const doc = { date: v.date, sample: false };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.date || '')) throw new Error('Pick a report date.');
  for (const g of G) {
    const o = {};
    fieldsOf(g).forEach((f) => {
      const x = num(pid(g.k, f));
      if (x != null) {
        if (!Number.isFinite(x) || x < 0) throw new Error(`${g.name}: positions must be numbers of zero or more.`);
        o[f] = x;
      }
    });
    if (Object.keys(o).length) {
      if (o.l == null || o.s == null) throw new Error(`${g.name}: enter both longs and shorts.`);
      doc[g.k] = o;
    } else if (g.core) throw new Error(`Enter longs and shorts for ${g.name}.`);
  }
  const oi = num('oi'); if (oi != null) doc.oi = oi;
  const tr = {}, total = num('t-total'); if (total != null) tr.total = total;
  TRD_ORDER.forEach(([k, f]) => { const x = num(tid(k, f)); if (x != null) (tr[k] = tr[k] || {})[f] = x; });
  if (Object.keys(tr).length) doc.tr = tr;
  const cc = {}; CONC.forEach(([k]) => { const x = num('c-' + k); if (x != null) cc[k] = x; });
  if (Object.keys(cc).length) doc.conc = cc;
  const ch = {}, doi = num('d-oi'); if (doi != null) ch.oi = doi;
  POS_ORDER.forEach(([k, f]) => { const x = num(did(k, f)); if (x != null) (ch[k] = ch[k] || {})[f] = x; });
  if (Object.keys(ch).length) doc.chg = ch;
  const nt = (v.notes || '').trim(); if (nt) doc.notes = nt;
  return doc;
}

/* ---------- CSV (positions, open interest, notes) ---------- */
const CSV_COLS = [['date'], ['mm_long', 'mm', 'l'], ['mm_short', 'mm', 's'], ['mm_spread', 'mm', 'sp'], ['sd_long', 'sd', 'l'], ['sd_short', 'sd', 's'], ['sd_spread', 'sd', 'sp'],
  ['nr_long', 'nr', 'l'], ['nr_short', 'nr', 's'], ['pm_long', 'pm', 'l'], ['pm_short', 'pm', 's'], ['or_long', 'or', 'l'], ['or_short', 'or', 's'], ['or_spread', 'or', 'sp'], ['open_interest'], ['notes']];
const esc = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function toCSV(rows) {
  return [CSV_COLS.map((c) => c[0]).join(',')].concat(rows.map((r) => CSV_COLS.map(([n, k, f]) =>
    esc(n === 'date' ? r.date : n === 'open_interest' ? r.oi : n === 'notes' ? r.notes : r[k] ? r[k][f] : '')).join(','))).join('\n');
}
function splitLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
export function fromCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('The file has no data rows.');
  const head = splitLine(lines[0]).map((x) => x.trim().toLowerCase());
  ['date', 'mm_long', 'mm_short', 'sd_long', 'sd_short', 'nr_long', 'nr_short'].forEach((c) => { if (head.indexOf(c) < 0) throw new Error('Missing column: ' + c); });
  return lines.slice(1).map((line, n) => {
    const c = splitLine(line), v = (name) => (head.indexOf(name) < 0 ? '' : (c[head.indexOf(name)] || '').trim());
    const date = v('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Row ${n + 2}: date must look like 2026-12-01.`);
    const doc = { date, sample: false };
    CSV_COLS.forEach(([name, k, f]) => {
      if (!k) return;
      const raw = v(name); if (raw === '') return;
      const x = Number(raw);
      if (!Number.isFinite(x) || x < 0) throw new Error(`Row ${n + 2}: ${name} must be a number of zero or more.`);
      (doc[k] = doc[k] || {})[f] = x;
    });
    ['mm', 'sd', 'nr'].forEach((k) => { if (!hasPair(doc, k)) throw new Error(`Row ${n + 2}: ${gname(k)} needs longs and shorts.`); });
    const oi = v('open_interest'); if (oi !== '' && Number.isFinite(Number(oi))) doc.oi = Number(oi);
    const nt = v('notes'); if (nt) doc.notes = nt;
    return doc;
  });
}

/* ---------- sample data ---------- */
export function sampleDocs(now = new Date()) {
  const end = new Date(lastTue(now) + 'T00:00:00Z');
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(end); d.setUTCDate(d.getUTCDate() - i * 7);
    const w = 11 - i;
    out.push({
      date: d.toISOString().slice(0, 10), sample: true,
      mm: { l: 168000 + Math.round(17000 * Math.sin(w * 0.9)), s: 38000 + Math.round(9000 * Math.cos(w * 1.1)) },
      sd: { l: 23000 + Math.round(3500 * Math.cos(w * 0.8)), s: 92000 + Math.round(14000 * Math.sin(w * 0.7 + 1)) },
      nr: { l: 26500 + Math.round(2500 * Math.sin(w * 1.4)), s: 13500 + Math.round(2200 * Math.cos(w * 1.2)) },
      oi: 505000 + Math.round(12000 * Math.sin(w * 0.6)),
    });
  }
  return out;
}
