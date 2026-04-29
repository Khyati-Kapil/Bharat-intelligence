# Assumptions Log

This document records assumptions we made to move forward quickly, ranked by potential impact if wrong.

## High-impact assumptions (most risky)
### 1) Payment-to-shift allocation can be approximated deterministically at worker level
- Why we assumed it: transfer feeds do not always map cleanly 1:1 to shift entries.
- If wrong: shift-level owed/overpaid attribution could be inaccurate.
- Mitigation: mark uncertain outcomes for manual review; avoid silent forced allocation.

### 2) Current worker registry can reconcile most historical identity variants
- Why we assumed it: no immutable historical identity key was provided in logs/transfers.
- If wrong: unresolved or mismatched workers increase false discrepancy rates.
- Mitigation: confidence tagging + ambiguity reasons + manual verification queue.

### 3) Currency normalization heuristic is safe enough for mixed-format rates
- Why we assumed it: wage file mixes precision and possibly unit conventions.
- If wrong: expected wage can be off by order-of-magnitude.
- Mitigation: root-cause tagging + mandatory spot-check for wage outliers.

## Medium-impact assumptions
### 4) `work_date` is a valid proxy for shift period when precise boundaries are unavailable
- If wrong: effective-date matching near boundaries may choose wrong rate.

### 5) Missing timezone metadata indicates risk, not automatic invalidity
- If wrong: date bucketing can drift enough to misclassify pay period.

### 6) Last-10-digit phone normalization is acceptable across all records
- If wrong: collision risk increases in edge cases.

## Lower-impact assumptions
### 7) UTRs are unique in the transfer dataset
- If wrong: duplicate transfer accounting may distort actual payouts.

### 8) Role/state/seniority in worker registry represent the correct payout context
- If wrong: expected wage can be based on stale attributes.

## Questions we would ask stakeholders (in priority order)
1. Are bank transfers batched weekly, daily, or per shift?
2. Is historical role/seniority/state available by date?
3. Which vendor app produces timezone-free timestamps?
4. Is there a hidden immutable user key in raw mobile event payloads?
5. Are reversals/manual corrections included in `bank_transfers.csv`?

## Confidence policy tied to assumptions
- Assumptions 1–3 directly gate confidence level and review status.
- Any row depending on unresolved high-impact assumptions should not be auto-remediated.
