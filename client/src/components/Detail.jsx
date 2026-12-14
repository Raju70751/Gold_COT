import React from 'react';
import { G, fmt, sgn, net, chg, oiChg, longSide } from '../lib/model.js';

const HEAD = ['Category', 'Long', 'Short', 'Spread', 'Net', 'Δ Long', 'Δ Short', 'Δ Spread', '% OI long', '% OI short', 'Traders L / S / Sp'];
const CONC_ROWS = [['Top 4 traders · gross', 'g4'], ['Top 8 traders · gross', 'g8'], ['Top 4 traders · net', 'n4'], ['Top 8 traders · net', 'n8']];

const Delta = ({ d }) => <td className={`num ${d == null ? '' : d >= 0 ? 'up' : 'down'}`}>{sgn(d)}</td>;

export default function Detail({ rows, selIdx }) {
  if (!rows.length) return null;
  const i = selIdx, r = rows[i];
  const oi = r.oi != null ? r.oi : longSide(r), oc = oiChg(rows, i);
  const pct = (v) => (v == null || !oi ? '–' : ((v / oi) * 100).toFixed(1) + '%');
  return (
    <section className="panel">
      <div className="panel-head"><h2>Report detail · {r.date}</h2></div>
      <div className="oiline">
        <span>Open interest <b>{fmt(oi)}</b></span>
        {oc != null && <span className={`num ${oc >= 0 ? 'up' : 'down'}`}>{oc >= 0 ? '▲' : '▼'} {fmt(Math.abs(oc))} vs prior week</span>}
        {r.tr && r.tr.total != null && <span>Traders <b>{fmt(r.tr.total)}</b></span>}
        {r.notes && <span>{r.notes}</span>}
      </div>
      <div className="tablewrap">
        <table>
          <thead><tr>{HEAD.map((x, n) => <th key={x} className={n === 0 ? 'l' : ''}>{x}</th>)}</tr></thead>
          <tbody>
            {G.filter((g) => r[g.k]).map((g) => {
              const x = r[g.k], n = net(r, g.k), tr = r.tr && r.tr[g.k];
              return (
                <tr key={g.k}>
                  <td className="cat"><span className="sw" style={{ '--c': `var(${g.v})` }} />{g.name}</td>
                  <td className="num">{fmt(x.l)}</td><td className="num">{fmt(x.s)}</td><td className="num">{fmt(x.sp)}</td>
                  <td className={`num ${n == null ? '' : n >= 0 ? 'up' : 'down'}`}>{sgn(n)}</td>
                  <Delta d={chg(rows, i, g.k, 'l')} /><Delta d={chg(rows, i, g.k, 's')} /><Delta d={g.sp ? chg(rows, i, g.k, 'sp') : null} />
                  <td className="num">{pct(x.l)}</td><td className="num">{pct(x.s)}</td>
                  <td className="num">{tr ? [tr.l, tr.s, tr.sp].filter((v) => v != null).join(' / ') : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {r.conc && (
        <div className="conc">
          {CONC_ROWS.map(([lab, p]) => {
            const L = r.conc[p + 'l'], S = r.conc[p + 's'];
            if (L == null && S == null) return null;
            return <div key={p}><span>{lab}</span><b>Long {L != null ? L.toFixed(1) + '%' : '–'} · Short {S != null ? S.toFixed(1) + '%' : '–'}</b></div>;
          })}
        </div>
      )}
    </section>
  );
}
