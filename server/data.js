const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

let reconciledData = [];

function loadData() {
    return new Promise((resolve, reject) => {
        const results = [];
        const filePath = path.join(__dirname, '..', 'data', 'reconciled_output.csv');
        if (!fs.existsSync(filePath)) {
            console.warn('reconciled_output.csv not found');
            resolve([]);
            return;
        }

        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => {
                reconciledData = results.map(row => ({
                    ...row,
                    hours_worked: parseFloat(row.hours_worked),
                    expected_pay: parseInt(row.expected_pay),
                    actual_pay: parseInt(row.actual_pay),
                    difference: parseInt(row.difference),
                    needs_manual_review: row.needs_manual_review === 'True'
                }));
                resolve(reconciledData);
            })
            .on('error', reject);
    });
}

function getData() {
    return reconciledData;
}

module.exports = { loadData, getData };
