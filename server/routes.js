const express = require('express');
const fs = require('fs');
const path = require('path');
const { getData } = require('./data');

const router = express.Router();

function workerKey(r) {
  const wid = String(r.worker_id ?? '').trim();
  if (wid && !['nan', 'null', 'undefined'].includes(wid.toLowerCase())) return `id:${wid}`;
  const name = String(r.worker_name ?? '').trim().toLowerCase();
  return name ? `name:${name}` : 'name:unknown';
}
function isReviewRequired(r) {
  const reason = String(r.review_reason ?? '').trim();
  const hasReason = reason.length > 0 && reason !== '-';
  const hasDiff = Number(r.difference || 0) !== 0;
  return Boolean(r.needs_manual_review || hasReason || hasDiff);
}

router.get('/reconciled', (req, res) => {
  let rows = getData();
  const filter = (req.query.filter || 'all').toLowerCase();

  if (filter === 'underpaid') rows = rows.filter((r) => r.difference > 0);
  if (filter === 'overpaid') rows = rows.filter((r) => r.difference < 0);
  if (filter === 'review_required') rows = rows.filter((r) => isReviewRequired(r));

  res.json({ total: rows.length, data: rows });
});

router.get('/metrics', (req, res) => {
  const rows = getData();
  const net = new Map();
  for (const r of rows) {
    const key = workerKey(r);
    net.set(key, (net.get(key) || 0) + Number(r.difference || 0));
  }
  let underpaidWorkersCount = 0;
  let overpaidWorkersCount = 0;
  for (const v of net.values()) {
    if (v > 0) underpaidWorkersCount += 1;
    if (v < 0) overpaidWorkersCount += 1;
  }
  res.json({
    rows: rows.length,
    uniqueWorkers: net.size,
    underpaidWorkersCount,
    overpaidWorkersCount,
  });
});

router.get('/summary', (req, res) => {
  const p = path.join(__dirname, '..', 'data', 'forensics.json');
  if (!fs.existsSync(p)) return res.status(404).json({ error: 'forensics.json not found' });
  res.json(JSON.parse(fs.readFileSync(p, 'utf8')));
});

module.exports = router;
