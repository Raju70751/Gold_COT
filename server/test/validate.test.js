const assert = require('assert');
const { validateReport } = require('../lib/validate');

const ok = {
  date: '2026-12-01',
  mm: { l: 120824, s: 28530, sp: 33566 }, sd: { l: 25156, s: 196201, sp: 12797 }, nr: { l: 40457, s: 20105 },
  oi: 349733, notes: ' hello ', tr: { total: 245, mm: { l: 58 } }, evil: { $where: '1' },
};
const d = validateReport(ok);
assert.strictEqual(d.notes, 'hello');
assert.strictEqual(d.evil, undefined);
assert.deepStrictEqual(d.tr, { total: 245, mm: { l: 58 } });

assert.throws(() => validateReport({ ...ok, date: '12/01/2026' }), /date/);
assert.throws(() => validateReport({ ...ok, mm: undefined }), /required/);
assert.throws(() => validateReport({ ...ok, mm: { l: 5 } }), /both longs and shorts/);
assert.throws(() => validateReport({ ...ok, sd: { l: -1, s: 2 } }), /zero or more/);
assert.throws(() => validateReport({ ...ok, oi: 'x' }), /oi/);
console.log('validate.test.js: all checks passed');
