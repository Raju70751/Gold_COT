// Optional: read a COT screenshot with Claude. Only active when ANTHROPIC_API_KEY is set.
// Pasting the report text is more accurate and needs no API key.
const express = require('express');

const router = express.Router();

const PROMPT = `The attached image is a screenshot of a CFTC "Disaggregated Commitments of Traders - Futures Only" report for GOLD (COMEX). Read the numbers from the rows labelled "All" only (ignore "Old" and "Other"). Never guess: if a number is cut off, blurry or not visible, use null for it.

Reply with only one JSON object in exactly this shape:
{"date":"YYYY-MM-DD","oi":number|null,
"positions":[13 numbers],
"changes_oi":number|null,"changes":[13 numbers]|null,
"traders_total":number|null,"traders":[11 numbers]|null,
"concentration":[8 numbers]|null}

"date" is the report date in the header line (for example "December 01, 2026" becomes "2026-12-01").
"positions" is the All row of the Positions block after open interest, in this column order: Producer/Merchant long, Producer/Merchant short, Swap Dealers long, Swap Dealers short, Swap Dealers spreading, Managed Money long, Managed Money short, Managed Money spreading, Other Reportables long, Other Reportables short, Other Reportables spreading, Nonreportable long, Nonreportable short.
"changes_oi" and "changes" are the row under "Changes in Commitments from", with the same column order (open interest first, then the 13 columns).
"traders_total" and "traders" are the All row of "Number of Traders in Each Category": the total, then the first 11 columns in the same order (no nonreportable columns).
"concentration" is the All row of the largest-traders block, eight percentages left to right: gross 4 long, gross 4 short, gross 8 long, gross 8 short, net 4 long, net 4 short, net 8 long, net 8 short.
Write numbers without thousands separators, and keep minus signs. Use null for a whole array only if that block is not in the image.`;

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

router.get('/config', (_req, res) => res.json({ screenshot: !!process.env.ANTHROPIC_API_KEY }));

router.post('/screenshot', async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(501).json({ error: 'Screenshot import is off. Set ANTHROPIC_API_KEY in server/.env, or paste the report text.' });
  }
  const { image, mediaType } = req.body || {};
  if (typeof image !== 'string' || !TYPES.includes(mediaType)) {
    return res.status(400).json({ error: 'Send a PNG, JPG, WebP or GIF screenshot.' });
  }
  if (image.length > 9_000_000) return res.status(413).json({ error: 'Screenshot is too large (max about 6 MB).' });
  try {
    const Anthropic = require('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: PROMPT },
        ],
      }],
    });
    const text = (msg.content.find((b) => b.type === 'text') || {}).text || '';
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b < a) return res.status(422).json({ error: 'Could not read numbers from that screenshot. Try a clearer crop, or paste the text.' });
    res.json(JSON.parse(text.slice(a, b + 1)));
  } catch (err) {
    console.error('screenshot import failed:', err.message);
    res.status(502).json({ error: 'Could not read that screenshot. Paste the report text instead.' });
  }
});

module.exports = router;
