# Bharat Intelligence - Forensic Payroll Reconciliation

## What this project does
This project reconstructs expected shift-level wages, reconciles them against bank transfers, and highlights discrepancies for operations triage.

Input files:
- `data/supervisor_logs.csv`
- `data/bank_transfers.csv`
- `data/wage_rates.csv`
- `data/workers.csv`

Output files:
- `data/reconciled_output.csv`
- `data/forensics.json`

## Architecture
- `data_processing/`
  - cleaning, identity resolution, wage lookup, reconciliation, forensics aggregation
- `server/`
  - API endpoints for reconciled rows, summary, and metrics
- `client/`
  - operations dashboard for discrepancy triage

## Reconciled output schema
Each row in `reconciled_output.csv` includes:
- `worker_id`
- `worker_name`
- `shift_start`
- `shift_end`
- `hours_worked`
- `expected_pay` (paise)
- `actual_pay` (paise)
- `difference` (`expected - actual`)
- `needs_manual_review` (boolean)
- `review_reason` (string)
- `confidence_level` (`high|medium|low`)
- `worker_review_summary` (aggregated worker-level cause counts for triage UI)

## Setup
From repo root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install pandas thefuzz python-Levenshtein
```

## Run data pipeline
```bash
python3 data_processing/reconcile.py
python3 data_processing/forensics.py
```

## Run backend
```bash
cd server
npm install
node index.js
```

## Run frontend
```bash
cd client
npm install
npm run dev
```

## API quick checks
```bash
curl "http://localhost:3001/api/reconciled?filter=all"
curl "http://localhost:3001/api/reconciled?filter=underpaid"
curl "http://localhost:3001/api/reconciled?filter=review_required"
curl "http://localhost:3001/api/summary"
curl "http://localhost:3001/api/metrics"
```

## Data correctness validation (must run)
Run after generating `reconciled_output.csv`:

```bash
source .venv/bin/activate
python3 - <<'PY'
import pandas as pd
from pathlib import Path
p = Path('data/reconciled_output.csv')
df = pd.read_csv(p)
for c in ['expected_pay','actual_pay','difference']:
    df[c] = pd.to_numeric(df[c], errors='coerce').fillna(0)

balance_ok = int(df['expected_pay'].sum() - df['actual_pay'].sum()) == int(df['difference'].sum())
under_amt = int(df.loc[df['difference']>0,'difference'].sum())
over_amt = int(abs(df.loc[df['difference']<0,'difference'].sum()))

worker_net = {}
for _, r in df.iterrows():
    wid = str(r.get('worker_id','')).strip()
    key = f"id:{wid}" if wid and wid.lower() not in {'nan','null','undefined'} else f"name:{str(r.get('worker_name','')).strip().lower()}"
    worker_net[key] = worker_net.get(key, 0) + float(r['difference'])
under_workers = sum(1 for v in worker_net.values() if v > 0)
over_workers = sum(1 for v in worker_net.values() if v < 0)

print('rows:', len(df))
print('balance_ok:', balance_ok)
print('total_owed_paise:', under_amt)
print('total_overpaid_paise:', over_amt)
print('underpaid_workers_net:', under_workers)
print('overpaid_workers_net:', over_workers)
PY
```

## Current known caveats (important)
- Payment allocation is deterministic but simplified (worker-level, first-fit by time) and may not perfectly model batched transfer realities.
- Some review reasons are code-based and should be interpreted using `FORENSICS.md`.
- For high-stakes payout remediation, run manual review for ambiguous identity/rate/timezone rows.

## UI metric definition
- `Risk Rate` = `(rows with non-empty review_reason) / (total reconciled rows) * 100`.
- This avoids inflating risk to near-100% when `needs_manual_review` is broadly set by mismatch flags.

## Deliverables checklist
- Working code: Python + Node API + React UI
- `FORENSICS.md`
- `DECISIONS.md`
- `ASSUMPTIONS.md`
- `AI_USAGE.md`
- 10-minute no-edit video walkthrough
