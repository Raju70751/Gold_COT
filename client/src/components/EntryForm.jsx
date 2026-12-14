import React, { useEffect, useRef, useState } from 'react';
import {
  G, fieldsOf, FLAB, POS_ORDER, TRD_ORDER, CONC, gname, fmt, sgn,
  parseReport, check, docFromAI, docToForm, formToDoc, emptyForm, pid, tid, did,
} from '../lib/model.js';
import { api } from '../api.js';

const toBase64 = (file) => new Promise((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(String(fr.result).split(',')[1]);
  fr.onerror = () => reject(new Error('Could not read that file.'));
  fr.readAsDataURL(file);
});

function MiniSection({ title, items, v, set, attrs }) {
  return (
    <>
      <h3>{title}</h3>
      <div className="mini">
        {items.map(([id, lab]) => (
          <label key={id}>{lab}<input type="number" inputMode="decimal" value={v[id] ?? ''} onChange={(e) => set(id, e.target.value)} {...attrs} /></label>
        ))}
      </div>
    </>
  );
}

export default function EntryForm({ existing, editing, onSave, onCancel, screenshot }) {
  const [v, setV] = useState(emptyForm());
  const [extras, setExtras] = useState(false);
  const [msg, setMsg] = useState(null);
  const [pmsg, setPmsg] = useState(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const armed = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    armed.current = null;
    if (editing) { setV(docToForm(editing)); setExtras(!!(editing.chg || editing.tr || editing.conc)); setMsg(null); }
    else setV(emptyForm());
  }, [editing]);

  const set = (id, val) => { setV((p) => ({ ...p, [id]: val })); armed.current = null; };

  const submit = async (e) => {
    e.preventDefault();
    let doc;
    try { doc = formToDoc(v); } catch (err) { return setMsg({ t: err.message, err: true }); }
    if (existing.has(doc.date) && editing?.date !== doc.date && armed.current !== doc.date) {
      armed.current = doc.date;
      return setMsg({ t: `A report for ${doc.date} already exists. Press save again to replace it.`, err: true });
    }
    setBusy(true);
    try {
      const wasEdit = !!editing;
      await onSave(doc, editing?.date);
      setV(emptyForm()); armed.current = null;
      setMsg({ t: wasEdit ? 'Report updated.' : 'Report saved.' });
    } catch (err) { setMsg({ t: err.message, err: true }); }
    setBusy(false);
  };

  // one button: read the report (text first, else screenshot), check it, and save it
  const readReport = async () => {
    const say = (t, err) => setPmsg({ t, err });
    if (!text.trim() && !file) return say('Paste the report text or attach a screenshot first.', true);
    setBusy(true);
    let doc, via;
    try {
      if (text.trim()) { doc = parseReport(text); via = 'text'; }
      else { say('Reading the screenshot…'); doc = docFromAI(await api.screenshot(await toBase64(file), file.type)); via = 'screenshot'; }
    } catch (err) { setBusy(false); return say(err.message || 'Could not read the report.', true); }
    setV(docToForm(doc)); setExtras(true); armed.current = null;
    const problems = check(doc);
    if (problems.length) { setBusy(false); return say(`Filled the form for ${doc.date} but did not save: ${problems.join(' ')} Fix the numbers, then press Save report.`, true); }
    if (existing.has(doc.date)) { armed.current = doc.date; setBusy(false); return say(`Filled the form for ${doc.date}. That week is already saved, so press Save report to replace it.`); }
    try {
      await onSave(doc, null);
      setV(emptyForm()); setText(''); setFile(null); if (fileRef.current) fileRef.current.value = '';
      say(`Saved the ${doc.date} report from the ${via}. Totals match open interest.`);
    } catch (err) { say(`The checks passed but saving failed: ${err.message}`, true); }
    setBusy(false);
  };

  return (
    <section className="panel" id="entry">
      <div className="panel-head"><h2>{editing ? 'Edit report' : 'Add weekly report'}</h2><span className="sub">Released Fridays, data as of Tuesday.</span></div>

      <div className="pastebox">
        <h3 style={{ marginTop: 0 }}>Update from the CFTC report</h3>
        <label>Paste the report text (most accurate: exact digits)
          <textarea rows="4" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={'GOLD - COMMODITY EXCHANGE INC.\nDisaggregated Commitments of Traders - Futures Only, December 01, 2026\n…'} />
        </label>
        {screenshot && (
          <div className="shotrow">
            <label className="filebtn">Or attach a screenshot
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            <span className="sub">{file ? `Attached: ${file.name}` : 'No screenshot attached. Claude reads it, so digits can be misread; the checks below catch most slips.'}</span>
          </div>
        )}
        <div className="actions" style={{ marginTop: 10 }}>
          <button className="btn primary" type="button" disabled={busy} onClick={readReport}>Read report and save</button>
          {pmsg && <span className={`msg ${pmsg.err ? 'err' : ''}`} role="status">{pmsg.t}</span>}
        </div>
        <div className="sub" style={{ marginTop: 6 }}>The report is saved only if its long and short totals match open interest. If a check fails, the form is filled so you can fix the numbers first.</div>
      </div>

      <form onSubmit={submit} noValidate>
        <label style={{ marginTop: 0, maxWidth: 200 }}>Report date (Tuesday)
          <input type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} required />
        </label>
        <div className="form-grid" style={{ marginTop: 12 }}>
          {G.map((g) => {
            const l = v[pid(g.k, 'l')], s = v[pid(g.k, 's')];
            const n = l === '' || s === '' || l == null || s == null ? null : Number(l) - Number(s);
            return (
              <fieldset key={g.k} style={{ '--c': `var(${g.v})` }}>
                <legend><span className="sw" style={{ '--c': `var(${g.v})` }} />{g.name}<span className="req">{g.core ? 'required' : 'optional'}</span></legend>
                {fieldsOf(g).map((f) => (
                  <label key={f}>{FLAB[f]}<input type="number" min="0" inputMode="numeric" value={v[pid(g.k, f)] ?? ''} onChange={(e) => set(pid(g.k, f), e.target.value)} /></label>
                ))}
                <div className="netline">Net <b className={`num ${n == null ? '' : n >= 0 ? 'up' : 'down'}`}>{n == null ? '–' : sgn(n)}</b></div>
              </fieldset>
            );
          })}
        </div>
        <div className="row">
          <label>Open interest<input type="number" min="0" inputMode="numeric" value={v.oi ?? ''} onChange={(e) => set('oi', e.target.value)} /></label>
          <label style={{ gridColumn: 'span 2' }}>Notes (optional)
            <input type="text" maxLength="200" value={v.notes ?? ''} placeholder="e.g. FOMC week, price at resistance" onChange={(e) => set('notes', e.target.value)} />
          </label>
        </div>

        <details open={extras} onToggle={(e) => setExtras(e.currentTarget.open)}>
          <summary>More details: weekly changes, trader counts, concentration</summary>
          <MiniSection title="Change from prior week (contracts)" v={v} set={set} attrs={{ step: '1' }}
            items={[['d-oi', 'Open interest'], ...POS_ORDER.map(([k, f]) => [did(k, f), `${gname(k)} ${FLAB[f].toLowerCase()}`])]} />
          <MiniSection title="Number of traders" v={v} set={set} attrs={{ min: '0', step: '1' }}
            items={[['t-total', 'All traders'], ...TRD_ORDER.map(([k, f]) => [tid(k, f), `${gname(k)} ${FLAB[f].toLowerCase()}`])]} />
          <MiniSection title="Open interest held by the largest traders (%)" v={v} set={set} attrs={{ min: '0', step: '0.1' }}
            items={CONC.map(([k, lab]) => ['c-' + k, lab])} />
        </details>

        <div className="actions">
          <button className="btn primary" type="submit" disabled={busy}>{editing ? 'Update report' : 'Save report'}</button>
          {editing && <button className="btn" type="button" onClick={onCancel}>Cancel edit</button>}
          {msg && <span className={`msg ${msg.err ? 'err' : ''}`} role="status">{msg.t}</span>}
        </div>
      </form>
    </section>
  );
}
