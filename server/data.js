const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

let reconciledData = [];

function loadData() {
  return new Promise((resolve, reject) => {
    const rows = [];
    const filePath = path.join(__dirname, '..', 'data', 'reconciled_output.csv');
    if (!fs.existsSync(filePath)) return resolve([]);

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => rows.push({
        ...row,
        hours_worked: Number(row.hours_worked || 0),
        expected_pay: Number(row.expected_pay || 0),
        actual_pay: Number(row.actual_pay || 0),
        difference: Number(row.difference || 0),
        needs_manual_review: String(row.needs_manual_review).toLowerCase() === 'true',
      }))
      .on('end', () => {
        reconciledData = rows;
        resolve(reconciledData);
      })
      .on('error', reject);
  });
}

function getData() {
  return reconciledData;
}

module.exports = { loadData, getData };
