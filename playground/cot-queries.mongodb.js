/* MongoDB Playground for the Gold COT Ledger.
   1. Connect to your database in the MongoDB extension (see VSCODE-GUIDE.md).
   2. Open this file and press the "Play" button at the top right.
   Select a few lines first to run only those. */

// The database this app uses
use('gold_cot');

// Latest 5 weeks, newest first
db.reports.find({}, { date: 1, oi: 1, 'mm.l': 1, 'mm.s': 1, 'sd.l': 1, 'sd.s': 1, sample: 1 }).sort({ date: -1 }).limit(5);

// How many weeks are saved
db.reports.countDocuments();

// One specific week
db.reports.findOne({ date: '2026-12-01' });

// Managed Money net position over time (longs minus shorts)
db.reports.aggregate([
  { $match: { 'mm.l': { $exists: true } } },
  { $project: { _id: 0, date: 1, mmNet: { $subtract: ['$mm.l', '$mm.s'] } } },
  { $sort: { date: 1 } },
]);

// Remove only the sample rows (safe: real reports have sample: false)
// db.reports.deleteMany({ sample: true });

// DANGER: deletes every report. Uncomment only if you are sure.
// db.reports.deleteMany({});
