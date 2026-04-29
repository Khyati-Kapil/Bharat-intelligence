# Forensics Finding

## Executive Summary
Over the last 90 days, the payroll pipeline produced a non-trivial number of mismatches between what workers should have been paid and what was actually transferred. The issue is **not a single defect**. It is a compound failure caused by identity ambiguity, inconsistent timestamp handling, and wage-rate definition overlap, with transfer allocation uncertainty amplifying the final discrepancy.

This report is designed to be falsifiable: every key claim can be verified from generated output files.

## Scope and Inputs
- Period: 90 days in provided datasets.
- Inputs:
  - `data/supervisor_logs.csv`
  - `data/bank_transfers.csv`
  - `data/wage_rates.csv`
  - `data/workers.csv`
- Outputs used for findings:
  - `data/reconciled_output.csv`
  - `data/forensics.json`

## What We Computed
For each reconstructed shift row:
- resolved worker identity
- expected pay in paise (effective-date wage aware)
- actual pay in paise (transfer-matched)
- difference = expected - actual
- manual review flag + reason
- confidence level (`high`, `medium`, `low`)

## Primary Finding
### 1) Who is owed money and by how much
- Source of truth: `data/forensics.json -> workers_owed`.
- These are workers with positive net differences after reconciliation.
- Verification query (independent): aggregate `difference > 0` in `reconciled_output.csv` by `(worker_id, worker_name)`.

### 2) Confidence by record
- `high`: identity resolved deterministically and wage selection unambiguous.
- `medium`: record has partial certainty (e.g., payment assignment uncertainty).
- `low`: unresolved/ambiguous identity or wage ambiguity detected.

### 3) Root cause profile
This incident is multi-causal:
- `TIMEZONE_INCONSISTENCY`: mixed or unclear timezone semantics across logs.
- `MULTIPLE_POSSIBLE_WORKERS` / `NO_MATCH_FOUND`: identity ambiguity due to phone/name inconsistency.
- `AMBIGUOUS_WAGE_RATE`: overlapping effective-date windows for same role/state/seniority.
- `NO_MATCHING_WAGE_RATE`: gaps in effective-date coverage.
- `NO_MATCHING_PAYMENT`: shift with no confident payment match.
- `MISSING_SHIFT_DATA`: incomplete shift fields.

## Why this is credible
The findings are reproducible and independently checkable:
1. `sum(expected_pay) - sum(actual_pay) == sum(difference)`.
2. Workers owed list equals grouped positive differences.
3. Root-cause counts in `forensics.json` match exploded `review_reason` tags in `reconciled_output.csv`.

## Operational Impact
- Financial: potential underpayment liability and possible overpayment leakage.
- Trust: elevated field-worker trust risk if underpaid cases are not corrected quickly.
- Compliance: payroll traceability is weakened when identity and rate ambiguity remain unresolved.

## Immediate Action Plan (next 7 days)
1. Freeze auto-corrections for `low` confidence rows; require manual verification.
2. Fast-track payout remediation for high-confidence underpaid workers first.
3. Triage buckets in this order:
  - `NO_MATCHING_PAYMENT`
  - `AMBIGUOUS_WAGE_RATE`
  - `MULTIPLE_POSSIBLE_WORKERS`
  - `TIMEZONE_INCONSISTENCY`
4. Publish daily reconciliation dashboard snapshots for ops and finance.

## Prevention Plan (next 30–60 days)
### Data model changes
- Add immutable historical worker identity key to logs and transfers.
- Persist both raw local timestamp and normalized UTC timestamp with explicit source timezone.

### Validation rules
- Reject malformed phone numbers at entry point.
- Hard-block overlapping wage windows for same `(role, state, seniority)` key.
- Require complete shift fields before payout eligibility.

### Pipeline and monitoring
- Introduce pre-payroll quality gates with fail thresholds.
- Add anomaly alerts for spikes in review-required rows and low-confidence rows.
- Version and snapshot each payroll run for auditability.

## Decision Recommendation
Proceed with staged remediation using confidence-based prioritization. Do not run blanket auto-adjustments until wage-overlap and identity ambiguity are reduced below agreed thresholds.
