# Bharat Intelligence - Forensic Payroll Reconciliation

## 1) High-level architecture
- `data_processing/`: Python forensic reconciliation engine (cleaning, identity resolution, wage application, reconciliation, forensics report).
- `server/`: Express API serving reconciled rows and summary statistics.
- `client/`: React dashboard for discrepancy review and filtering.
- `data/`: Input CSVs + generated outputs (`reconciled_output.csv`, `forensics.json`).

## 2) Data processing design
- Cleaning:
  - Phone normalization to canonical 10-digit format.
  - Name normalization (lowercase, punctuation strip, accent normalization).
  - Timestamp parsing with timezone awareness and inconsistency tagging.
- Identity resolution:
  - Exact phone match first.
  - Fuzzy name scoring fallback with ambiguity detection.
  - Outputs confidence level (`high|medium|low`) and reason tags.
- Shift reconstruction:
  - Per-log shift record from `work_date` and `hours`; missing/invalid fields flagged.
- Wage application:
  - Effective-date aware selection by `(role, state, seniority)`.
  - Explicit `AMBIGUOUS_WAGE_RATE` for overlapping windows.
  - Currency normalization to paise.
- Payment reconciliation:
  - Match transfers per resolved worker, mark `NO_MATCHING_PAYMENT` where needed.
  - Compute `difference = expected_pay - actual_pay`.

## 3) Output schema (implemented)
- `worker_id`
- `worker_name`
- `shift_start`
- `shift_end`
- `hours_worked`
- `expected_pay` (paise)
- `actual_pay` (paise)
- `difference` (expected - actual)
- `needs_manual_review`
- `review_reason`
- `confidence_level`

## 4) Backend API
- `GET /api/reconciled?filter=all|underpaid|overpaid|review_required`
- `GET /api/summary` (reads `data/forensics.json`)

Summary fields:
- `total_owed_paise`
- `total_overpaid_paise`
- `discrepancy_count`
- `total_affected_workers`

## 5) Frontend
- Table view of reconciled rows.
- Filters: all, underpaid, review required.
- Discrepancy highlighting.
- Dashboard cards for total owed and affected workers.

## 6) Forensics findings template
Use this structure in incident reports:
- Which workers are owed:
  - Pull from `forensics.json -> workers_owed`.
- Confidence bands:
  - High: exact phone match + deterministic wage.
  - Medium: fuzzy identity or payment allocation uncertainty.
  - Low: unresolved/ambiguous identity or wage overlap.
- Root causes (multi-cause allowed):
  - `TIMEZONE_INCONSISTENCY`
  - `AMBIGUOUS_WAGE_RATE`
  - `MULTIPLE_POSSIBLE_WORKERS`
  - `NO_MATCHING_WAGE_RATE`
  - `NO_MATCHING_PAYMENT`
  - `MISSING_SHIFT_DATA`

## 7) Run instructions
### Python pipeline
1. `python3 -m venv .venv && source .venv/bin/activate`
2. `pip install pandas thefuzz python-Levenshtein`
3. `python3 data_processing/reconcile.py`
4. `python3 data_processing/forensics.py`

### API server
1. `cd server`
2. `npm install`
3. `node index.js`

### Frontend
1. `cd client`
2. `npm install`
3. `npm run dev`

## 8) Prevention recommendations
- Schema changes:
  - Store immutable worker identity key in logs/transfers (not just names/phones).
  - Add explicit timezone columns and standardized UTC ingestion.
- Validation:
  - Reject invalid phones and missing shift hours at ingest.
  - Block overlapping wage windows for same `(role,state,seniority)`.
- Pipeline:
  - Add data-quality checks before payroll close.
  - Maintain reconciliation snapshots with signed run metadata.
- Monitoring:
  - Alerts for unresolved identities, wage ambiguity, and high discrepancy rate.

## Note
Local execution in this environment is currently blocked until Python dependencies are installed (`pandas` missing).
