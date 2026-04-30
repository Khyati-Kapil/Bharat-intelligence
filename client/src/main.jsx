import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const API = 'http://localhost:3001/api';
const NAV = ['Reconciliation Dashboard', 'Discrepancies', 'Workers', 'Payments', 'Wage Rates', 'Reports'];
const ALL_COLUMNS = ['worker_name', 'shift_start', 'hours_worked', 'expected_pay', 'actual_pay', 'difference', 'confidence_level', 'worker_review_summary'];

const formatPaise = (v) => `₹${(Number(v || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const formatInr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const confidenceClass = (l) => (String(l || '').toLowerCase() === 'high' ? 'pill high' : String(l || '').toLowerCase() === 'medium' ? 'pill medium' : 'pill low');
const humanizeReason = (reason) => {
  const raw = String(reason || '').trim();
  if (!raw || raw === '-') return 'No review issue detected';
  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  const labels = {
    AMBIGUOUS_WAGE_RATE: 'Ambiguous wage rate window',
    NO_MATCHING_PAYMENT: 'Missing payment match for this shift',
    NO_MATCHING_WAGE_RATE: 'No wage rate found for shift date',
    MULTIPLE_POSSIBLE_WORKERS: 'Multiple possible worker identities',
    NO_MATCH_FOUND: 'Worker identity not resolved',
    TIMEZONE_INCONSISTENCY: 'Timezone inconsistency in source data',
    MISSING_SHIFT_DATA: 'Missing shift data fields',
    UNDERPAID: 'Underpaid',
    OVERPAID: 'Overpaid'
  };
  return parts.map((p) => labels[p] || p.replaceAll('_', ' ')).join('; ');
};
const statusReason = (r) => {
  const reasonCodes = String(r.review_reason || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const diff = Number(r.difference || 0);

  // Cause priority: explicit root-cause codes first
  if (reasonCodes.includes('NO_MATCHING_PAYMENT')) return 'Missing payment for this shift';
  if (reasonCodes.includes('AMBIGUOUS_WAGE_RATE')) return 'Ambiguous wage rate window';
  if (reasonCodes.includes('NO_MATCHING_WAGE_RATE')) return 'No wage rate found for shift date';
  if (reasonCodes.includes('MULTIPLE_POSSIBLE_WORKERS')) return 'Identity ambiguity (multiple worker matches)';
  if (reasonCodes.includes('NO_MATCH_FOUND')) return 'Identity not resolved';
  if (reasonCodes.includes('TIMEZONE_INCONSISTENCY')) return 'Timezone inconsistency in source logs';
  if (reasonCodes.includes('MISSING_SHIFT_DATA')) return 'Missing shift data';

  // Fallbacks from financial outcome
  if (diff > 0) return 'Underpayment detected (amount mismatch)';
  if (diff < 0) return 'Overpayment detected (amount mismatch)';
  return 'No issue detected';
};
const workerKey = (r) => {
  const wid = String(r.worker_id ?? '').trim();
  if (wid && wid.toLowerCase() !== 'nan' && wid.toLowerCase() !== 'null' && wid.toLowerCase() !== 'undefined') {
    return `id:${wid}`;
  }
  const name = String(r.worker_name ?? '').trim().toLowerCase();
  return name ? `name:${name}` : 'name:unknown';
};

function MetricCard({ title, value, hint, tone = 'neutral' }) {
  return <div className={`metric ${tone}`}><div className="metricTitle">{title}</div><div className="metricValue">{value}</div><div className="metricHint">{hint}</div></div>;
}

function App() {
  const [allRows, setAllRows] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [discrepancy, setDiscrepancy] = useState('all');
  const [section, setSection] = useState('Reconciliation Dashboard');
  const [loading, setLoading] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(ALL_COLUMNS);
  const [workerSearch, setWorkerSearch] = useState('');

  const isReviewRequired = (r) => {
    const hasReason = String(r.review_reason || '').trim().length > 0 && String(r.review_reason || '').trim() !== '-';
    const hasDiff = Number(r.difference || 0) !== 0;
    return Boolean(r.needs_manual_review || hasReason || hasDiff);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        fetch(`${API}/reconciled?filter=all&limit=50000`).then((r) => r.json()),
        fetch(`${API}/reconciled?filter=${activeFilter}&limit=50000`).then((r) => r.json()),
        fetch(`${API}/summary`).then((r) => r.json()),
        fetch(`${API}/metrics`).then((r) => r.json()),
      ]);

      const allResp = results[0].status === 'fulfilled' ? results[0].value : { data: [] };
      const tableResp = results[1].status === 'fulfilled' ? results[1].value : { data: [] };
      const summaryResp = results[2].status === 'fulfilled' ? results[2].value : null;
      const metricsResp = results[3].status === 'fulfilled' ? results[3].value : null;

      const allPayload = allResp?.data || [];
      const tablePayload = tableResp?.data || [];
      setAllRows(allPayload);
      setRows(tablePayload);
      setSummary(summaryResp);
      setMetrics(metricsResp);
      // Keep selection stable; do not auto-open first row on filter changes.
      if (selected) {
        const stillVisible = tablePayload.find((r) => r.log_id === selected.log_id || (r.worker_id === selected.worker_id && r.shift_start === selected.shift_start && r.expected_pay === selected.expected_pay));
        if (!stillVisible) setSelected(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [activeFilter]);

  const filteredRows = useMemo(() => rows.filter((r) => {
    if (reviewOnly && !isReviewRequired(r)) return false;
    if (discrepancy === 'underpaid' && !(r.difference > 0)) return false;
    if (discrepancy === 'overpaid' && !(r.difference < 0)) return false;
    if (workerSearch.trim()) {
      const q = workerSearch.trim().toLowerCase();
      const byName = String(r.worker_name || '').toLowerCase().includes(q);
      const byId = String(r.worker_id || '').toLowerCase().includes(q);
      if (!byName && !byId) return false;
    }
    return true;
  }), [rows, reviewOnly, discrepancy, workerSearch]);

  const kpis = useMemo(() => {
    const totalExpected = allRows.reduce((s, r) => s + Number(r.expected_pay || 0), 0);
    const totalPaid = allRows.reduce((s, r) => s + Number(r.actual_pay || 0), 0);
    const underpaid = allRows.filter((r) => r.difference > 0).reduce((s, r) => s + Number(r.difference || 0), 0);
    const overpaid = Math.abs(allRows.filter((r) => r.difference < 0).reduce((s, r) => s + Number(r.difference || 0), 0));
    const needsReview = allRows.filter((r) => String(r.review_reason || '').trim() !== '').length;
    // Worker-level NET discrepancy counts (matches forensic interpretation and bash validation)
    const workerNet = new Map();
    for (const r of allRows) {
      const key = workerKey(r);
      workerNet.set(key, (workerNet.get(key) || 0) + Number(r.difference || 0));
    }
    let underpaidWorkersCount = 0;
    let overpaidWorkersCount = 0;
    for (const net of workerNet.values()) {
      if (net > 0) underpaidWorkersCount += 1;
      if (net < 0) overpaidWorkersCount += 1;
    }
    // Count unique workers even when some rows are unresolved.
    const workers = new Set(
      allRows
        .map((r) => workerKey(r))
        .filter((k) => k !== 'name:unknown')
    ).size;
    return { totalExpected, totalPaid, underpaid, overpaid, needsReview, workers, underpaidWorkersCount, overpaidWorkersCount };
  }, [allRows]);

  const strictReviewCount = allRows.filter((r) => String(r.review_reason || '').trim() !== '').length;
  const riskRate = allRows.length ? ((strictReviewCount / allRows.length) * 100).toFixed(1) : '0.0';

  const exportCsv = () => {
    const headers = visibleColumns;
    const lines = [headers.join(',')].concat(filteredRows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replaceAll('"', '""')}"`).join(',')));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'reconciliation_export.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const toggleColumns = () => setVisibleColumns((v) => v.length === ALL_COLUMNS.length ? ['worker_name', 'expected_pay', 'actual_pay', 'difference', 'worker_review_summary'] : ALL_COLUMNS);

  const tabContent = {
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

        {section === 'Reconciliation Dashboard' ? <>
          <section className="tableWrap glass">
            <div className="tableHeader"><div><h3>Reconciliation Details</h3><p>{Math.min(filteredRows.length, 100)} rows in current view</p></div><div className="headerActions"><input className="searchInput" placeholder="Search worker name / ID" value={workerSearch} onChange={(e) => setWorkerSearch(e.target.value)} /><button className="secondary" onClick={exportCsv}>Export CSV</button><button className="secondary" onClick={toggleColumns}>Columns</button></div></div>
            <div className="tableScroll">
              <table>
                <thead><tr>
                  {visibleColumns.includes('worker_name') && <th>Worker</th>}
                  {visibleColumns.includes('shift_start') && <th>Shift</th>}
                  {visibleColumns.includes('hours_worked') && <th>Hours</th>}
                  {visibleColumns.includes('expected_pay') && <th>Expected</th>}
                  {visibleColumns.includes('actual_pay') && <th>Paid</th>}
                  {visibleColumns.includes('difference') && <th>Diff</th>}
                  <th>Status</th>
                  {visibleColumns.includes('confidence_level') && <th>Confidence</th>}
                  <th>Action</th>
                  {visibleColumns.includes('worker_review_summary') && <th>Reason</th>}
                </tr></thead>
                <tbody>{filteredRows.slice(0, 100).flatMap((r, i) => {
                  const isOpen = selected === r;
                  const cells = [];
                  if (visibleColumns.includes('worker_name')) cells.push(<td key="w">{r.worker_name}<div className="sub">{r.worker_id || 'UNRESOLVED'}</div></td>);
                  if (visibleColumns.includes('shift_start')) cells.push(<td key="s">{r.shift_start}</td>);
                  if (visibleColumns.includes('hours_worked')) cells.push(<td key="h">{r.hours_worked}</td>);
                  if (visibleColumns.includes('expected_pay')) cells.push(<td key="e">{formatPaise(r.expected_pay)}</td>);
                  if (visibleColumns.includes('actual_pay')) cells.push(<td key="a">{formatPaise(r.actual_pay)}</td>);
                  if (visibleColumns.includes('difference')) cells.push(<td key="d" className={Number(r.difference) === 0 ? '' : Number(r.difference) > 0 ? 'danger' : 'ok'}>{formatPaise(r.difference)}</td>);
                  cells.push(
                    <td key="st">
                      {Number(r.difference) > 0 ? 'UNDERPAID' : Number(r.difference) < 0 ? 'OVERPAID' : 'MATCHED'}
                    </td>
                  );
                  if (visibleColumns.includes('confidence_level')) cells.push(<td key="c"><span className={confidenceClass(r.confidence_level)}>{r.confidence_level || 'low'}</span></td>);
                  cells.push(<td key="act"><button className="secondary" onClick={(e) => { e.stopPropagation(); setSelected(isOpen ? null : r); }}>{isOpen ? 'Hide Details' : 'View Details'}</button></td>);
                  if (visibleColumns.includes('worker_review_summary')) cells.push(<td key="wrs">{String(r.worker_review_summary || '-')}</td>);

                  const colSpan = cells.length;
                  let detailRow = null;
                  if (isOpen) {
                    const hours = Number(r.hours_worked || 0);
                    const expectedPaise = Number(r.expected_pay || 0);
                    const derivedRatePaise = hours > 0 ? expectedPaise / hours : 0;
                    const recomputedExpected = Math.round(hours * derivedRatePaise);
                    const variance = expectedPaise - recomputedExpected;
                    detailRow = (
                      <tr key={`detail-${i}`} className="detailRow">
                        <td colSpan={colSpan}>
                          <div className="inlineDetails">
                            <div><b>Worker</b><p>{r.worker_name} ({r.worker_id || 'UNRESOLVED'})</p></div>
                            <div><b>Shift Date</b><p>{r.shift_start}</p></div>
                            <div><b>Hours Worked</b><p>{hours}</p></div>
                            <div><b>Hourly Rate (derived)</b><p>{formatInr(derivedRatePaise / 100)}</p></div>
                            <div><b>Expected (recomputed)</b><p>{formatPaise(recomputedExpected)}</p></div>
                            <div><b>Expected (stored)</b><p>{formatPaise(expectedPaise)}</p></div>
                            <div><b>Variance</b><p className={variance === 0 ? '' : 'danger'}>{formatPaise(variance)}</p></div>
                            <div><b>Actual Paid</b><p>{formatPaise(r.actual_pay)}</p></div>
                            <div><b>Difference</b><p>{formatPaise(r.difference)}</p></div>
                            <div><b>Review Required</b><p>{isReviewRequired(r) ? 'Yes' : 'No'}</p></div>
                            <div><b>Reason</b><p>{String(r.worker_review_summary || '-')}</p></div>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                  return [
                    <tr key={`row-${i}`} onClick={() => setSelected(r)} className={isOpen ? 'selected' : ''}>{cells}</tr>,
                    detailRow
                  ].filter(Boolean);
                })}</tbody>
              </table>
            </div>
          </section>
        </> : tabContent[section]}
      </main>

      <aside className="filters glass"><h3>Filters</h3><label>Discrepancy</label><select value={discrepancy} onChange={(e) => setDiscrepancy(e.target.value)}><option value="all">All</option><option value="underpaid">Underpaid</option><option value="overpaid">Overpaid</option></select><label>Review Status</label><div className="checkbox"><input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} /> Needs review only</div><label>Server Filter</label><select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}><option value="all">All</option><option value="underpaid">Underpaid</option><option value="overpaid">Overpaid</option><option value="review_required">Review Required</option></select><div className="summaryBox"><h4>Forensics Summary</h4><p>Total Owed: {formatPaise(summary?.summary?.total_owed_paise || 0)}</p><p>Total Overpaid: {formatPaise(summary?.summary?.total_overpaid_paise || 0)}</p><p>Discrepancies: {summary?.summary?.discrepancy_count || 0}</p></div></aside>
    </div></div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
