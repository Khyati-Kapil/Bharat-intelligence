const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { getData } = require('./data');

router.get('/summary', (req, res) => {
    try {
        const forensicsPath = path.join(__dirname, '..', 'data', 'forensics.json');
        if (fs.existsSync(forensicsPath)) {
            const data = JSON.parse(fs.readFileSync(forensicsPath, 'utf8'));
            res.json(data);
        } else {
            res.status(404).json({ error: "Forensics report not found" });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/reconciled', (req, res) => {
    const data = getData();
    let filtered = data;

    const filterType = req.query.filter; // 'underpaid', 'overpaid', 'review_required', 'all'
    if (filterType === 'underpaid') {
        filtered = filtered.filter(row => row.difference > 0);
    } else if (filterType === 'overpaid') {
        filtered = filtered.filter(row => row.difference < 0);
    } else if (filterType === 'review_required') {
        filtered = filtered.filter(row => row.needs_manual_review);
    }

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    
    const paginated = filtered.slice(startIndex, endIndex);

    res.json({
        total: filtered.length,
        page,
        limit,
        data: paginated
    });
});

module.exports = router;
