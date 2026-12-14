// Run with: npm --prefix client test
import assert from 'assert';
import fs from 'fs';
import { parseReport, check, docToForm, formToDoc, toCSV, fromCSV, lastTue, docFromAI } from '../src/lib/model.js';

const report = fs.readFileSync(new URL('./sample-report.txt', import.meta.url), 'utf8');

// 1. the pasted CFTC text is read completely and its totals add up
const doc = parseReport(report);
assert.strictEqual(doc.date, '2026-12-01');
assert.strictEqual(doc.oi, 349733);
assert.deepStrictEqual(doc.mm, { l: 120824, s: 28530, sp: 33566 });
assert.deepStrictEqual(doc.nr, { l: 40457, s: 20105 });
assert.strictEqual(doc.chg.oi, -23830);
assert.strictEqual(doc.tr.total, 245);
assert.strictEqual(doc.conc.n8s, 50.8);
assert.deepStrictEqual(check(doc), []);

// 2. a mistyped digit is caught (this is the 20,530 vs 28,530 slip)
const bad = structuredClone(doc); bad.mm.s = 20530;
assert.ok(check(bad).some((m) => /Short-side total/.test(m)));

// 3. form round trip keeps every field
const back = formToDoc(docToForm(doc));
assert.deepStrictEqual(back, { ...doc, sample: false });

// 4. CSV round trip
const csv = toCSV([doc]);
const [c] = fromCSV(csv);
assert.strictEqual(c.mm.sp, 33566);
assert.strictEqual(c.oi, 349733);

// 5. the screenshot reader's JSON becomes the same document
const ai = docFromAI({
  date: '2026-12-01', oi: 349733,
  positions: [12686, 13231, 25156, 196201, 12797, 120824, 28530, 33566, 84178, 25234, 20069, 40457, 20105],
  changes_oi: -23830, changes: [-115, -6691, 4257, 1623, -18438, -2058, 7059, -989, 4353, 1347, -8278, -2562, 537],
});
assert.deepStrictEqual(check(ai), []);
assert.throws(() => docFromAI({ oi: 1 }), /date/);

// 6. most recent Tuesday
assert.strictEqual(lastTue(new Date(2026, 11, 6)), '2026-12-01'); // Sunday 6 Dec -> Tuesday 1 Dec
assert.strictEqual(lastTue(new Date(2026, 11, 1)), '2026-12-01'); // a Tuesday stays itself

console.log('model.test.js: all checks passed');
