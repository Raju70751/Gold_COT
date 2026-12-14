import React from 'react';
import { G, fmt, sgn, net, netChg, oiChg, longSide } from '../lib/model.js';

const Delta = ({ d, unit }) => (d == null ? null : (
  <div className={`ls num ${d >= 0 ? 'up' : 'down'}`}>{d >= 0 ? '▲' : '▼'} {fmt(Math.abs(d))} {unit}</div>
));

export default function Strip({ rows }) {
  if (!rows.length) return null;
  const i = rows.length - 1, r = rows[i];
  const oi = r.oi != null ? r.oi : longSide(r);
  return (
    <section className="strip" aria-label="Latest week">
      <div className="stat" style={{ '--c': 'var(--ink)' }}>
        <div className="nm"><span className="sw" />Open interest</div>
        <div className="big">{fmt(oi)}</div>
        <div className="ls num">As of {r.date}</div>
        <Delta d={oiChg(rows, i)} unit="vs prior week" />
      </div>
      {G.filter((g) => r[g.k] && r[g.k].l != null && r[g.k].s != null).map((g) => {
        const n = net(r, g.k);
        return (
          <div className="stat" key={g.k} style={{ '--c': `var(${g.v})` }}>
            <div className="nm"><span className="sw" />{g.name}</div>
            <div className={`big ${n >= 0 ? 'up' : 'down'}`}>{sgn(n)}</div>
            <div className="ls num">Net · L {fmt(r[g.k].l)} / S {fmt(r[g.k].s)}{r[g.k].sp != null ? ` / Sp ${fmt(r[g.k].sp)}` : ''}</div>
            <Delta d={netChg(rows, i, g.k)} unit="net vs prior week" />
          </div>
        );
      })}
    </section>
  );
}
