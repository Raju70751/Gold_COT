// Adds the 2026-12-01 report so a fresh database is not empty. Safe to run more than once.
require('dotenv').config();
const mongoose = require('mongoose');
const Report = require('./models/Report');

const report = {
  date: '2026-12-01',
  sample: false,
  oi: 349733,
  pm: { l: 12686, s: 13231 },
  sd: { l: 25156, s: 196201, sp: 12797 },
  mm: { l: 120824, s: 28530, sp: 33566 },
  or: { l: 84178, s: 25234, sp: 20069 },
  nr: { l: 40457, s: 20105 },
  tr: { total: 245, pm: { l: 14, s: 11 }, sd: { l: 19, s: 21, sp: 19 }, mm: { l: 58, s: 31, sp: 40 }, or: { l: 64, s: 32, sp: 28 } },
  conc: { g4l: 23.9, g4s: 38.6, g8l: 33.8, g8s: 55.6, n4l: 21.6, n4s: 37.6, n8l: 30.2, n8s: 50.8 },
  chg: {
    oi: -23830,
    pm: { l: -115, s: -6691 }, sd: { l: 4257, s: 1623, sp: -18438 },
    mm: { l: -2058, s: 7059, sp: -989 }, or: { l: 4353, s: 1347, sp: -8278 },
    nr: { l: -2562, s: 537 },
  },
  notes: 'From the CFTC report',
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gold_cot');
  await Report.findOneAndReplace({ date: report.date }, report, { upsert: true });
  console.log(`Seeded report for ${report.date}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
