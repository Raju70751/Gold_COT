const mongoose = require('mongoose');

const num = { type: Number, min: 0 };
const group = new mongoose.Schema({ l: num, s: num, sp: num }, { _id: false });

// One document per COT report date (the "as of" Tuesday). Dates are kept as YYYY-MM-DD strings.
const ReportSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    pm: group, // Producer/Merchant/Processor/User
    sd: group, // Swap Dealers
    mm: group, // Managed Money
    or: group, // Other Reportables
    nr: group, // Nonreportable positions
    oi: num, // open interest
    tr: mongoose.Schema.Types.Mixed, // number of traders per category
    conc: mongoose.Schema.Types.Mixed, // % of OI held by largest 4 / 8 traders
    chg: mongoose.Schema.Types.Mixed, // change from the prior week (as printed in the report)
    notes: { type: String, maxlength: 200 },
    sample: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.model('Report', ReportSchema);
