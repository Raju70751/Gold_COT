import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { G } from '../lib/model.js';
import { buildChart } from '../lib/chartConfig.js';

const TABS = [['trend', 'Trend'], ['snap', 'Positions'], ['net', 'Net'], ['chg', 'Weekly change'], ['mix', 'Open interest mix']];
const METRICS = [['ls', 'Longs / Shorts'], ['net', 'Net'], ['oi', 'Open interest']];
const RANGES = [[8, '8W'], [13, '13W'], [26, '26W'], [52, '52W'], [9999, 'All']];

export default function ChartPanel({ rows, selIdx, onSelect, loaded, onSample, busy }) {
  const [view, setView] = useState('trend');
  const [metric, setMetric] = useState('ls');
  const [range, setRange] = useState(26);
  const [active, setActive] = useState({ mm: true, sd: true, nr: true, pm: false, or: false });
  const [theme, setTheme] = useState(0);
  const [key, setKey] = useState([]);
  const [height, setHeight] = useState(null);
  const canvas = useRef(null);
  const chartRef = useRef(null);

  // redraw with the right colours when the theme changes
  useEffect(() => {
    const bump = () => setTheme((t) => t + 1);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', bump);
    const mo = new MutationObserver(bump);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { mq.removeEventListener('change', bump); mo.disconnect(); };
  }, []);

  useEffect(() => {
    if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
    if (!rows.length || !canvas.current) return;
    const { cfg, key: k, height: h } = buildChart({ rows, i: selIdx, view, metric, range, active });
    setKey(k); setHeight(h);
    chartRef.current = new Chart(canvas.current, cfg);
    return () => { if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; } };
  }, [rows, selIdx, view, metric, range, active, theme]);

  const has = rows.length > 0;
  return (
    <section className="panel">
      <div className="panel-head">
        <div className="tabs">
          {TABS.map(([v, t]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{t}</button>)}
        </div>
        {has && (
          <label className="weekpick" style={{ margin: 0 }}>Report week
            <select value={rows[selIdx].date} onChange={(e) => onSelect(e.target.value)}>
              {[...rows].reverse().map((r) => <option key={r.date} value={r.date}>{r.date}{r.sample ? ' (sample)' : ''}</option>)}
            </select>
          </label>
        )}
      </div>

      {has ? (
        <div>
          {view === 'trend' && (
            <div className="controls">
              <div className="chips">
                {G.map((g) => (
                  <button key={g.k} className="chip" style={{ '--c': `var(${g.v})` }} aria-pressed={active[g.k]}
                    onClick={() => setActive((a) => ({ ...a, [g.k]: !a[g.k] }))}>
                    <span className="sw" style={{ '--c': `var(${g.v})` }} />{g.name}
                  </button>
                ))}
              </div>
              <div className="ctlgroup">
                <div className="seg">{METRICS.map(([v, t]) => <button key={v} aria-pressed={metric === v} onClick={() => setMetric(v)}>{t}</button>)}</div>
                <div className="seg">{RANGES.map(([v, t]) => <button key={v} aria-pressed={range === v} onClick={() => setRange(v)}>{t}</button>)}</div>
              </div>
            </div>
          )}
          <div className="chart-box" style={height ? { height } : undefined}>
            <canvas ref={canvas} role="img" aria-label="COT positioning chart" />
          </div>
          <div className="key">
            {key.map(([kind, text, color], n) => (
              <span key={n}>
                {kind === 'solid' && <i />}
                {kind === 'dash' && <i className="dash" />}
                {kind === 'box' && <b style={{ background: color }} />}
                {text}
              </span>
            ))}
          </div>
        </div>
      ) : loaded && (
        <div className="empty">
          <b>No weeks recorded yet</b>
          Paste this week's CFTC report below, import a CSV of older weeks, or load sample data to see how the charts read.
          <div style={{ marginTop: 12 }}><button className="btn" disabled={busy} onClick={onSample}>Load sample data</button></div>
        </div>
      )}
    </section>
  );
}
