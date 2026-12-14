import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { toCSV, fromCSV, sampleDocs, lastTue } from './lib/model.js';
import Strip from './components/Strip.jsx';
import ChartPanel from './components/ChartPanel.jsx';
import Detail from './components/Detail.jsx';
import EntryForm from './components/EntryForm.jsx';
import History from './components/History.jsx';

export default function App() {
  const [rows, setRows] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [sel, setSel] = useState(null); // null = always the latest week
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [config, setConfig] = useState({ screenshot: false });
  const csvRef = useRef(null);
  const toastTimer = useRef(null);

  const load = useCallback(async () => {
    try { setRows(await api.list()); setError(''); }
    catch (e) { setError(e.message); }
    setLoaded(true);
  }, []);

  useEffect(() => { load(); api.config().then(setConfig).catch(() => {}); }, [load]);

  const flash = (t) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2800); };
  const guard = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); await load(); if (okMsg) flash(okMsg); }
    catch (e) { setError(e.message); }
    setBusy(false);
  };

  const selIdx = useMemo(() => {
    const i = rows.findIndex((r) => r.date === sel);
    return i < 0 ? rows.length - 1 : i;
  }, [rows, sel]);
  const existing = useMemo(() => new Set(rows.map((r) => r.date)), [rows]);
  const hasSample = rows.some((r) => r.sample);

  // throws on failure so the form can show the message
  const save = async (doc, oldDate) => {
    await api.save(doc);
    if (oldDate && oldDate !== doc.date) await api.remove(oldDate);
    setEditing(null);
    await load();
  };
  const edit = (r) => { setEditing(r); document.getElementById('entry')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const remove = (r) => guard(async () => { await api.remove(r.date); if (editing?.date === r.date) setEditing(null); }, 'Report deleted');

  const exportCsv = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toCSV(rows)], { type: 'text/csv' }));
    a.download = `gold-cot-${lastTue()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importCsv = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    guard(async () => {
      const res = await api.bulk(fromCSV(await f.text()));
      flash(`Imported: ${res.added} added, ${res.updated} updated`);
    });
  };

  return (
    <div className="wrap">
      <header>
        <div>
          <h1>Gold COT Ledger</h1>
          <div className="sub">CFTC Disaggregated Futures Only · COMEX Gold (code 088691) · XAUUSD positioning</div>
        </div>
        <div className="tools">
          <button className="btn" disabled={busy} onClick={() => csvRef.current?.click()}>Import CSV</button>
          <button className="btn" disabled={!rows.length} onClick={exportCsv}>Export CSV</button>
          {hasSample && <button className="btn warn" disabled={busy} onClick={() => guard(() => api.clearSample(), 'Sample data removed')}>Remove sample data</button>}
          <input ref={csvRef} type="file" accept=".csv,text/csv" hidden onChange={importCsv} />
        </div>
      </header>

      {error && <div className="banner" role="alert">{error}</div>}

      <Strip rows={rows} />
      <ChartPanel rows={rows} selIdx={selIdx} loaded={loaded} busy={busy}
        onSelect={(d) => setSel(rows.length && d === rows[rows.length - 1].date ? null : d)}
        onSample={() => guard(() => api.bulk(sampleDocs()), 'Sample data loaded')} />
      <Detail rows={rows} selIdx={selIdx} />
      <EntryForm existing={existing} editing={editing} onSave={save} onCancel={() => setEditing(null)} screenshot={config.screenshot} />
      <History rows={rows} loaded={loaded} onEdit={edit} onDelete={remove} />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
