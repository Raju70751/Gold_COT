import React, { useEffect, useRef, useState } from 'react';
import { G, fmt, sgn, net } from '../lib/model.js';

export default function History({ rows, loaded, onEdit, onDelete }) {
  const [armed, setArmed] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const del = (r) => {
    if (armed !== r.date) {
      setArmed(r.date);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setArmed(null), 3000);
      return;
    }
    setArmed(null);
    onDelete(r);
  };

  const gs = G.filter((g) => rows.some((r) => r[g.k]));
  return (
    <section className="panel">
      <div className="panel-head"><h2>History ({rows.length} {rows.length === 1 ? 'week' : 'weeks'})</h2></div>
      {rows.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th className="l" rowSpan="2">Date</th>
                {gs.map((g) => <th key={g.k} className="g" colSpan="3" style={{ '--c': `var(${g.v})` }}>{g.name}</th>)}
                <th rowSpan="2">OI</th><th className="l" rowSpan="2">Notes</th><th rowSpan="2" />
              </tr>
              <tr>{gs.flatMap((g) => [<th key={g.k + 'l'}>Long</th>, <th key={g.k + 's'}>Short</th>, <th key={g.k + 'n'}>Net</th>])}</tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r) => (
                <tr key={r.date}>
                  <td className="l num">{r.date}{r.sample && <span className="tag">sample</span>}</td>
                  {gs.flatMap((g) => {
                    const n = net(r, g.k);
                    return [
                      <td key={g.k + 'l'} className="num">{fmt(r[g.k] && r[g.k].l)}</td>,
                      <td key={g.k + 's'} className="num">{fmt(r[g.k] && r[g.k].s)}</td>,
                      <td key={g.k + 'n'} className={`num ${n == null ? '' : n >= 0 ? 'up' : 'down'}`}>{sgn(n)}</td>,
                    ];
                  })}
                  <td className="num">{fmt(r.oi)}</td>
                  <td className="l notes" title={r.notes || ''}>{r.notes || ''}</td>
                  <td>
                    <div className="rowbtns">
                      <button className="btn" onClick={() => onEdit(r)}>Edit</button>
                      <button className={`btn ${armed === r.date ? 'warn' : ''}`} onClick={() => del(r)}>{armed === r.date ? 'Sure?' : 'Delete'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : loaded && <div className="empty">Saved weeks will be listed here, newest first.</div>}
    </section>
  );
}
