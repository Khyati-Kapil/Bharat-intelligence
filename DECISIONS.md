# Product & Engineering Decisions

## Why this approach
We optimized for a tool that is both:
1. technically correct enough for forensic reconciliation, and
2. operationally usable by payroll ops teams under incident pressure.

This is why we chose transparent heuristics + explicit review flags over “black-box” matching.

## Stack decisions
### Python (pandas) for reconciliation
- Best fit for messy CSV ingestion, normalization, and forensic transforms.
- Easier to express effective-date logic and confidence tagging.

### Node + Express for API
- Lightweight and fast to stand up for internal ops consumption.
- Clear route boundaries (`/reconciled`, `/summary`) for frontend integration.

### React for triage UI
- Supports iterative ops workflows (filters, table scanning, row drilldown).
- Easy to evolve from MVP to production console.

## Core reconciliation decisions
### 1) Identity resolution strategy
- Priority order: exact phone → fuzzy name fallback.
- Ambiguity is surfaced, not hidden.
- Why: safer for payroll decisions than forced matches.

### 2) Wage application strategy
- Effective-date aware wage selection by `(role, state, seniority)`.
- If multiple matches exist, mark `AMBIGUOUS_WAGE_RATE`.
- Why: prevents silent wrong-rate selection.

### 3) Transfer matching strategy
- Transfer identity anchored by UTR.
- Worker-level payment assignment is deterministic but conservative.
- Why: reproducibility during investigation is prioritized.

### 4) Confidence model
- `high/medium/low` bands attached per row.
- Why: gives ops clear prioritization for manual review queues.

## UI decisions
### 1) Reconciliation-first layout
- Primary screen centers table and discrepancy signals.
- Why: most frequent ops action is row-level triage.

### 2) KPI cards + filters + drawer
- KPIs provide rapid situational awareness.
- Filters reduce analyst scanning cost.
- Drawer provides contextual facts for a selected case.

### 3) Keep actions explicit
- `Refresh Data`, `Export CSV`, `Columns`, pagination.
- Why: analysts need predictable controls in long sessions.

## Tradeoffs accepted
1. We favored explainability over aggressive auto-matching accuracy.
2. We used a simple confidence model for clarity over probabilistic complexity.
3. We shipped section-level views before deeper per-module workflows.

## Three things intentionally not over-engineered yet
1. No ML entity resolution model.
- Reason: incident response needs transparent deterministic logic first.

2. No optimization-heavy payment allocation solver.
- Reason: readability and auditability were prioritized in v1.

3. No role-based permissions/audit trail UI.
- Reason: outside current incident scope; should be phase-2 for production hardening.

## What we would do next (phase 2)
- Server-side pagination + sorting + saved filters.
- Dedicated discrepancy work queues by root-cause class.
- Human-in-the-loop resolution workflow with reasoned approvals.
- Data quality SLA dashboard (ingest validation pass/fail trends).
