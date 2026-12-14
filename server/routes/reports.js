const express = require('express');
const Report = require('../models/Report');
const { validateReport, HttpError } = require('../lib/validate');

const router = express.Router();

const clean = (d) => {
  const { _id, __v, createdAt, updatedAt, ...rest } = d;
  return rest;
};

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// List every report, oldest first (ready for charting)
router.get('/', wrap(async (_req, res) => {
  const docs = await Report.find().sort({ date: 1 }).lean();
  res.json(docs.map(clean));
}));

// Create or fully replace the report for :date
router.put('/:date', wrap(async (req, res) => {
  const doc = validateReport({ ...req.body, date: req.params.date });
  const saved = await Report.findOneAndReplace({ date: doc.date }, doc, {
    upsert: true, returnDocument: 'after', lean: true, runValidators: true,
  });
  res.json(clean(saved));
}));

// Bulk upsert (CSV import). $set keeps any fields the CSV does not carry (traders, changes, concentration).
router.post('/bulk', wrap(async (req, res) => {
  if (!Array.isArray(req.body) || !req.body.length) throw new HttpError(400, 'Send a non-empty array of reports.');
  if (req.body.length > 2000) throw new HttpError(400, 'Too many rows in one import (max 2000).');
  const docs = req.body.map(validateReport);
  const result = await Report.bulkWrite(
    docs.map((d) => ({ updateOne: { filter: { date: d.date }, update: { $set: d }, upsert: true } }))
  );
  res.json({ added: result.upsertedCount, updated: result.modifiedCount });
}));

// Remove all sample rows
router.delete('/', wrap(async (req, res) => {
  if (req.query.sample !== 'true') throw new HttpError(400, 'Use ?sample=true to remove sample data.');
  const r = await Report.deleteMany({ sample: true });
  res.json({ deleted: r.deletedCount });
}));

router.delete('/:date', wrap(async (req, res) => {
  const r = await Report.deleteOne({ date: req.params.date });
  if (!r.deletedCount) throw new HttpError(404, 'No report for that date.');
  res.json({ ok: true });
}));

module.exports = router;
