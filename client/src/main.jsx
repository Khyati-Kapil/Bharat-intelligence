import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const API = 'http://localhost:3001/api';
const NAV = ['Dashboard', 'Reconciliation', 'Discrepancies', 'Workers', 'Payments', 'Wage Rates', 'Reports'];
const ALL_COLUMNS = ['worker_name', 'shift_start', 'hours_worked', 'expected_pay', 'actual_pay', 'difference', 'confidence_level', 'review_reason'];

const formatPaise = (v) => `₹${(Number(v || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const confidenceClass = (l) => (String(l || '').toLowerCase() === 'high' ? 'pill high' : String(l || '').toLowerCase() === 'medium' ? 'pill medium' : 'pill low');

function MetricCard({ title, value, hint, tone = 'neutral' }) {
  return <div className={`metric ${tone}`}><div className="metricTitle">{title}</div><div className="metricValue">{value}</div><div className="metricHint">{hint}</div></div>;
}

function App() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [discrepancy, setDiscrepancy] = useState('all');
  const [section, setSection] = useState('Reconciliation');
  const [loading, setLoading] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(ALL_COLUMNS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const loadData = async () => {
    setLoading(true);
    const [a, b] = await Promise.all([
      fetch(`${API}/reconciled?filter=${activeFilter}&limit=50000`).then((r) => r.json()),
      fetch(`${API}/summary`).then((r) => r.json()),
    ]);
    const payload = a.data || [];
    setRows(payload);
    setSummary(b);
    if (payload.length) setSelected(payload[0]);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [activeFilter]);

  const filteredRows = useMemo(() => rows.filter((r) => {
    if (reviewOnly && !r.needs_manual_review) return false;
    if (discrepancy === 'underpaid' && !(r.difference > 0)) return false;
    if (discrepancy === 'overpaid' && !(r.difference < 0)) return false;
    return true;
  }), [rows, reviewOnly, discrepancy]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = filteredRows.slice(start, start + pageSize);

  useEffect(() => { setPage(1); }, [reviewOnly, discrepancy, activeFilter, pageSize]);

  const kpis = useMemo(() => {
    const totalExpected = rows.reduce((s, r) => s + Number(r.expected_pay || 0), 0);
    const totalPaid = rows.reduce((s, r) => s + Number(r.actual_pay || 0), 0);
    const underpaid = rows.filter((r) => r.difference > 0).reduce((s, r) => s + Number(r.difference || 0), 0);
    const overpaid = Math.abs(rows.filter((r) => r.difference < 0).reduce((s, r) => s + Number(r.difference || 0), 0));
    const needsReview = rows.filter((r) => r.needs_manual_review).length;
    // Count unique workers even when some rows are unresolved.
    const workers = new Set(
      rows
        .map((r) => (r.worker_id && String(r.worker_id).trim()) ? `id:${r.worker_id}` : `name:${String(r.worker_name || '').trim().toLowerCase()}`)
        .filter((k) => k !== 'name:')
    ).size;
    return { totalExpected, totalPaid, underpaid, overpaid, needsReview, workers };
  }, [rows]);

  const riskRate = rows.length ? ((kpis.needsReview / rows.length) * 100).toFixed(1) : '0.0';

  const exportCsv = () => {
    const headers = visibleColumns;
    const lines = [headers.join(',')].concat(filteredRows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replaceAll('"', '""')}"`).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'reconciliation_export.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const toggleColumns = () => setVisibleColumns((v) => v.length === ALL_COLUMNS.length ? ['worker_name', 'expected_pay', 'actual_pay', 'difference', 'review_reason'] : ALL_COLUMNS);

  const tabContent = {
    Dashboard: <section className="panel glass"><h2>Dashboard</h2><p>Executive snapshot of payroll risk.</p></section>,
    Discrepancies: <section className="panel glass"><h2>Discrepancies</h2><p>{rows.filter((r) => Number(r.difference) !== 0).length} discrepant rows identified.</p></section>,
    Workers: <section className="panel glass"><h2>Workers</h2><p>{kpis.workers} unique resolved workers in current data.</p></section>,
    Payments: <section className="panel glass"><h2>Payments</h2><p>Total paid: {formatPaise(kpis.totalPaid)} | Expected: {formatPaise(kpis.totalExpected)}</p></section>,
    'Wage Rates': <section className="panel glass"><h2>Wage Rates</h2><p>Ambiguous rate flags: {rows.filter((r) => String(r.review_reason || '').includes('AMBIGUOUS_WAGE_RATE')).length}</p></section>,
    Reports: <section className="panel glass"><h2>Reports</h2><p>Total owed: {formatPaise(summary?.summary?.total_owed_paise || 0)}</p></section>,
  };

  return (
    <div className="appBg"><div className="layout">
      <aside className="sidebar glass"><div className="brandWrap"><div className="brandDot" /><div><div className="brand">Bharat Intelligence</div></div></div>
        <nav>{NAV.map((n) => <button key={n} className={`navItem ${n === section ? 'active' : ''}`} onClick={() => setSection(n)}>{n}</button>)}</nav></aside>

      <main className="main">
        <header className="topbar glass"><div><h1>Payroll Reconciliation</h1><p>Audit expected vs paid wages, confidence, and root-cause flags across 90 days</p></div><div className="topActions"><span className="chip">Risk Rate {riskRate}%</span><button className="primary" onClick={loadData}>{loading ? 'Refreshing...' : 'Refresh Data'}</button></div></header>

        <section className="metrics">
          <MetricCard title="Total Workers" value={kpis.workers.toLocaleString('en-IN')} hint="Unique resolved worker IDs" />
          <MetricCard title="Expected" value={formatPaise(kpis.totalExpected)} hint="Computed from shifts + rates" />
          <MetricCard title="Paid" value={formatPaise(kpis.totalPaid)} hint="From bank transfers" />
          <MetricCard title="Underpayment" value={formatPaise(kpis.underpaid)} hint="Amount still owed" tone="danger" />
          <MetricCard title="Overpayment" value={formatPaise(kpis.overpaid)} hint="Potential recovery risk" tone="warn" />
          <MetricCard title="Needs Review" value={kpis.needsReview.toLocaleString('en-IN')} hint="Rows with ambiguity flags" tone="info" />
        </section>

        {section === 'Reconciliation' ? <>
          <section className="tableWrap glass">
            <div className="tableHeader"><div><h3>Reconciliation Details</h3><p>{filteredRows.length} rows in current view</p></div><div className="headerActions"><button className="secondary" onClick={exportCsv}>Export CSV</button><button className="secondary" onClick={toggleColumns}>Columns</button></div></div>
            <div className="tableScroll">
              <table>
                <thead><tr>
                  {visibleColumns.includes('worker_name') && <th>Worker</th>}
                  {visibleColumns.includes('shift_start') && <th>Shift</th>}
                  {visibleColumns.includes('hours_worked') && <th>Hours</th>}
                  {visibleColumns.includes('expected_pay') && <th>Expected</th>}
                  {visibleColumns.includes('actual_pay') && <th>Paid</th>}
                  {visibleColumns.includes('difference') && <th>Diff</th>}
                  {visibleColumns.includes('confidence_level') && <th>Confidence</th>}
                  {visibleColumns.includes('review_reason') && <th>Review Reason</th>}
                </tr></thead>
                <tbody>{pageRows.map((r, i) => <tr key={i} onClick={() => setSelected(r)} className={selected === r ? 'selected' : ''}>
                  {visibleColumns.includes('worker_name') && <td>{r.worker_name}<div className="sub">{r.worker_id || 'UNRESOLVED'}</div></td>}
                  {visibleColumns.includes('shift_start') && <td>{r.shift_start}</td>}
                  {visibleColumns.includes('hours_worked') && <td>{r.hours_worked}</td>}
                  {visibleColumns.includes('expected_pay') && <td>{formatPaise(r.expected_pay)}</td>}
                  {visibleColumns.includes('actual_pay') && <td>{formatPaise(r.actual_pay)}</td>}
                  {visibleColumns.includes('difference') && <td className={Number(r.difference) === 0 ? '' : Number(r.difference) > 0 ? 'danger' : 'ok'}>{formatPaise(r.difference)}</td>}
                  {visibleColumns.includes('confidence_level') && <td><span className={confidenceClass(r.confidence_level)}>{r.confidence_level || 'low'}</span></td>}
                  {visibleColumns.includes('review_reason') && <td>{r.review_reason || '-'}</td>}
                </tr>)}</tbody>
              </table>
            </div>
            <div className="pager">
              <div>Rows per page <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}><option>25</option><option>50</option><option>100</option><option>250</option></select></div>
              <div>{start + 1}-{Math.min(start + pageSize, filteredRows.length)} of {filteredRows.length}</div>
              <div className="pagerBtns"><button className="secondary" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Prev</button><button className="secondary" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>Next</button></div>
            </div>
          </section>
          {selected && <section className="drawer glass"><h3>Case Drawer</h3><div className="drawerGrid"><div><b>Worker</b><p>{selected.worker_name}</p></div><div><b>Shift</b><p>{selected.shift_start}</p></div><div><b>Expected</b><p>{formatPaise(selected.expected_pay)}</p></div><div><b>Actual</b><p>{formatPaise(selected.actual_pay)}</p></div></div></section>}
        </> : tabContent[section]}
      </main>

      <aside className="filters glass"><h3>Filters</h3><label>Discrepancy</label><select value={discrepancy} onChange={(e) => setDiscrepancy(e.target.value)}><option value="all">All</option><option value="underpaid">Underpaid</option><option value="overpaid">Overpaid</option></select><label>Review Status</label><div className="checkbox"><input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} /> Needs review only</div><label>Server Filter</label><select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}><option value="all">All</option><option value="underpaid">Underpaid</option><option value="overpaid">Overpaid</option><option value="review_required">Review Required</option></select><div className="summaryBox"><h4>Forensics Summary</h4><p>Total Owed: {formatPaise(summary?.summary?.total_owed_paise || 0)}</p><p>Total Overpaid: {formatPaise(summary?.summary?.total_overpaid_paise || 0)}</p><p>Discrepancies: {summary?.summary?.discrepancy_count || 0}</p></div></aside>
    </div></div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
