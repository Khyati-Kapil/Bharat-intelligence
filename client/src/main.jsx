import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';

const API = 'http://localhost:3001/api';

function App() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetch(`${API}/reconciled?filter=${filter}`).then((r) => r.json()).then((d) => setRows(d.data || []));
    fetch(`${API}/summary`).then((r) => r.json()).then(setSummary);
  }, [filter]);

  const affectedWorkers = useMemo(() => new Set(rows.map((r) => r.worker_id).filter(Boolean)).size, [rows]);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 16 }}>
      <h1>Forensic Payroll Reconciliation</h1>
      <div>
        <button onClick={() => setFilter('all')}>All</button>
        <button onClick={() => setFilter('underpaid')}>Underpaid</button>
        <button onClick={() => setFilter('review_required')}>Review Required</button>
      </div>
      <p>Total owed: {summary?.summary?.total_owed_paise ?? 0} paise</p>
      <p>Total affected workers: {affectedWorkers}</p>
      <table border="1" cellPadding="6" style={{ marginTop: 12, width: '100%' }}>
        <thead>
          <tr>
            <th>Worker</th><th>Shift</th><th>Expected</th><th>Actual</th><th>Diff</th><th>Review</th><th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ background: r.difference !== 0 ? '#ffe7d6' : 'white' }}>
              <td>{r.worker_name} ({r.worker_id || 'UNRESOLVED'})</td>
              <td>{r.shift_start}</td>
              <td>{r.expected_pay}</td>
              <td>{r.actual_pay}</td>
              <td>{r.difference}</td>
              <td>{r.review_reason}</td>
              <td>{r.confidence_level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
