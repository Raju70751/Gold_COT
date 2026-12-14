// Builds the Chart.js configuration for each view (trend, positions, net, weekly change, open-interest mix).
import { G, fmt, sgn, compact, sh, hasPair, net, chg, oiChg, longSide } from './model.js';

export const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const rgba = (hex, a) => {
  let s = hex.replace('#', ''); if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

function baseOpts(ink, grid) {
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
    scales: {
      x: { ticks: { color: ink, maxRotation: 0, autoSkipPadding: 14 }, grid: { display: false }, border: { color: grid } },
      y: { ticks: { color: ink, callback: (v) => compact.format(v) }, grid: { color: (c) => (c.tick.value === 0 ? ink : grid) }, border: { display: false } },
    },
  };
}

// returns { cfg, key, height } ; key items are [kind, text, color]
export function buildChart({ rows, i, view, metric, range, active }) {
  const ink = cssVar('--muted'), grid = cssVar('--line'), up = cssVar('--up'), down = cssVar('--down');
  const r = rows[i], gs = G.filter((g) => r[g.k]);
  const opts = baseOpts(ink, grid);
  let cfg, key, height = null;

  if (view === 'trend') {
    const data = rows.slice(-range), labels = data.map((x) => sh(x.date)), datasets = [];
    if (metric === 'oi') {
      datasets.push({ label: 'Open interest', data: data.map((x) => (x.oi != null ? x.oi : null)), borderColor: cssVar('--ink'), backgroundColor: cssVar('--ink'), borderWidth: 2.5, pointRadius: 3, tension: 0.25 });
      key = [['solid', 'Open interest'], ['text', `${data.length} of ${rows.length} weeks shown`]];
    } else {
      G.filter((g) => active[g.k] && data.some((x) => x[g.k])).forEach((g) => {
        const c = cssVar(g.v), base = { borderColor: c, backgroundColor: c, pointRadius: data.length > 30 ? 0 : 3, pointHoverRadius: 5, tension: 0.25 };
        if (metric === 'net') datasets.push({ ...base, label: g.name + ' net', data: data.map((x) => net(x, g.k)), borderWidth: 2.5 });
        else {
          datasets.push({ ...base, label: g.name + ' longs', data: data.map((x) => (x[g.k] ? x[g.k].l : null)), borderWidth: 2.5 });
          datasets.push({ ...base, label: g.name + ' shorts', data: data.map((x) => (x[g.k] ? x[g.k].s : null)), borderWidth: 2, borderDash: [6, 4] });
        }
      });
      key = metric === 'net' ? [['solid', 'Net (long minus short)'], ['text', `${data.length} of ${rows.length} weeks shown`]]
        : [['solid', 'Longs'], ['dash', 'Shorts'], ['text', `${data.length} of ${rows.length} weeks shown`]];
    }
    opts.plugins.tooltip.callbacks.title = (it) => 'COT as of ' + data[it[0].dataIndex].date;
    cfg = { type: 'line', data: { labels, datasets }, options: opts };
  } else if (view === 'snap') {
    const ds = [
      { label: 'Longs', data: gs.map((g) => r[g.k].l), backgroundColor: up },
      { label: 'Shorts', data: gs.map((g) => r[g.k].s), backgroundColor: down },
    ];
    if (gs.some((g) => r[g.k].sp != null)) ds.push({ label: 'Spreading', data: gs.map((g) => (r[g.k].sp != null ? r[g.k].sp : null)), backgroundColor: rgba(ink, 0.55) });
    ds.forEach((d) => { d.borderRadius = 3; });
    key = [['box', 'Longs', up], ['box', 'Shorts', down], ['box', 'Spreading', rgba(ink, 0.55)], ['text', `Week of ${r.date}`]];
    cfg = { type: 'bar', data: { labels: gs.map((g) => g.name), datasets: ds }, options: opts };
  } else if (view === 'net') {
    const prev = rows[i - 1], ng = gs.filter((g) => hasPair(r, g.k)), ds = [];
    if (prev) ds.push({ label: 'Prior week net', data: ng.map((g) => net(prev, g.k)), backgroundColor: rgba(ink, 0.35), borderRadius: 3 });
    ds.push({ label: 'Net', data: ng.map((g) => net(r, g.k)), backgroundColor: ng.map((g) => cssVar(g.v)), borderRadius: 3 });
    key = [['text', `Net = longs minus shorts · week of ${r.date}` + (prev ? ' · grey bars show the prior week' : '')]];
    cfg = { type: 'bar', data: { labels: ng.map((g) => g.name), datasets: ds }, options: opts };
  } else if (view === 'chg') {
    const pick = (f) => gs.map((g) => chg(rows, i, g.k, f));
    const ds = [
      { label: 'Change in longs', data: pick('l'), backgroundColor: up, borderRadius: 3 },
      { label: 'Change in shorts', data: pick('s'), backgroundColor: down, borderRadius: 3 },
    ];
    if (gs.some((g) => r[g.k].sp != null)) ds.push({ label: 'Change in spreading', data: pick('sp'), backgroundColor: rgba(ink, 0.55), borderRadius: 3 });
    const oc = oiChg(rows, i);
    key = [['box', 'Longs', up], ['box', 'Shorts', down], ['box', 'Spreading', rgba(ink, 0.55)], ['text', `Week of ${r.date} vs prior week` + (oc != null ? ` · open interest ${sgn(oc)}` : '')]];
    cfg = { type: 'bar', data: { labels: gs.map((g) => g.name), datasets: ds }, options: opts };
  } else { // mix: share of open interest by category, long side and short side
    height = 250;
    const oi = r.oi != null ? r.oi : longSide(r);
    const order = ['pm', 'sd', 'mm', 'or', 'nr'], segs = [];
    G.slice().sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)).forEach((g) => {
      if (!r[g.k]) return;
      const c = cssVar(g.v);
      segs.push({ label: g.name, color: c, raw: [r[g.k].l, r[g.k].s] });
      if (r[g.k].sp != null) segs.push({ label: g.name + ' spreading', color: rgba(c, 0.5), raw: [r[g.k].sp, r[g.k].sp] });
    });
    const ds = segs.map((s) => ({ label: s.label, raw: s.raw, data: s.raw.map((v) => (v == null || !oi ? null : (v / oi) * 100)), backgroundColor: s.color, borderColor: cssVar('--surface'), borderWidth: 1 }));
    const o = baseOpts(ink, grid);
    o.indexAxis = 'y';
    o.interaction = { mode: 'nearest', intersect: true };
    o.scales = {
      x: { stacked: true, min: 0, max: 100, ticks: { color: ink, callback: (v) => v + '%' }, grid: { color: grid }, border: { display: false } },
      y: { stacked: true, ticks: { color: ink }, grid: { display: false }, border: { color: grid } },
    };
    o.plugins.tooltip.callbacks.label = (c) => ` ${c.dataset.label}: ${c.parsed.x.toFixed(1)}% (${fmt(c.dataset.raw[c.dataIndex])})`;
    key = [['text', `Share of open interest ${fmt(oi)} · week of ${r.date} · lighter shades are spreading`], ...segs.filter((s) => !s.label.endsWith('spreading')).map((s) => ['box', s.label, s.color])];
    cfg = { type: 'bar', data: { labels: ['Long side', 'Short side'], datasets: ds }, options: o };
  }
  return { cfg, key, height };
}
