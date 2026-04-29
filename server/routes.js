const express = require('express');
const fs = require('fs');
const path = require('path');
const { getData } = require('./data');

const router = express.Router();

router.get('/reconciled', (req, res) => {
  let rows = getData();
  const filter = (req.query.filter || 'all').toLowerCase();

  if (filter === 'underpaid') rows = rows.filter((r) => r.difference > 0);
  if (filter === 'overpaid') rows = rows.filter((r) => r.difference < 0);
  if (filter === 'review_required') rows = rows.filter((r) => r.needs_manual_review);

  res.json({ total: rows.length, data: rows });
});

router.get('/summary', (req, res) => {
  const p = path.join(__dirname, '..', 'data', 'forensics.json');
  if (!fs.existsSync(p)) return res.status(404).json({ error: 'forensics.json not found' });
  res.json(JSON.parse(fs.readFileSync(p, 'utf8')));
});

module.exports = router;
