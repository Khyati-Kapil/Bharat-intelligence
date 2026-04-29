import os
from typing import Dict, List

import pandas as pd

from cleaner import parse_timestamp, to_date
from identity import IdentityResolver
from wages import WageCalculator


def _append_reason(reasons: List[str], reason: str):
    if reason and reason not in reasons:
        reasons.append(reason)


def run_pipeline(data_dir: str, output_dir: str) -> pd.DataFrame:
    workers = pd.read_csv(os.path.join(data_dir, "workers.csv"))
    logs = pd.read_csv(os.path.join(data_dir, "supervisor_logs.csv"))
    transfers = pd.read_csv(os.path.join(data_dir, "bank_transfers.csv"))
    wages = pd.read_csv(os.path.join(data_dir, "wage_rates.csv"))

    resolver = IdentityResolver(workers)
    wage_calc = WageCalculator(wages)

    transfer_rows = []
    for _, t in transfers.iterrows():
        ts, has_tz = parse_timestamp(t.get("transfer_timestamp"))
        idr = resolver.resolve(t.get("worker_phone"), t.get("worker_name"))
        transfer_rows.append(
            {
                "utr": t["utr"],
                "worker_id": idr.worker_id,
                "amount_paise": int(t["amount_paise"]),
                "transfer_ts": ts,
                "transfer_date": ts.date() if pd.notna(ts) else None,
                "has_tz": has_tz,
                "used": False,
            }
        )
    tr = pd.DataFrame(transfer_rows)

    rows: List[Dict] = []
    for _, log in logs.iterrows():
        reasons: List[str] = []
        confidence = "high"

        entered_at, has_tz = parse_timestamp(log.get("entered_at"))
        shift_date = to_date(log.get("work_date"))
        if shift_date is None or pd.isna(log.get("hours")):
            _append_reason(reasons, "MISSING_SHIFT_DATA")
        if entered_at is pd.NaT or not has_tz:
            _append_reason(reasons, "TIMEZONE_INCONSISTENCY")

        identity = resolver.resolve(log.get("worker_phone"), log.get("worker_name"))
        worker_id = identity.worker_id
        confidence = identity.confidence
        if not worker_id:
            _append_reason(reasons, identity.reason)

        worker_name = log.get("worker_name")
        expected_pay = 0
        hours = float(log.get("hours") or 0)

        if worker_id:
            w = workers[workers["worker_id"] == worker_id].iloc[0]
            worker_name = w["name"]
            wage = wage_calc.get_rate(w["role"], w["state"], w["seniority"], shift_date)
            if wage.reason:
                _append_reason(reasons, wage.reason)
            else:
                expected_pay = int(round(hours * wage.rate_paise))

        actual_pay = 0
        if worker_id:
            candidates = tr[(tr["worker_id"] == worker_id) & (~tr["used"])].sort_values("transfer_ts")
            if not candidates.empty and expected_pay > 0:
                idx = candidates.index[0]
                actual_pay = int(candidates.loc[idx, "amount_paise"])
                tr.at[idx, "used"] = True
            else:
                _append_reason(reasons, "NO_MATCHING_PAYMENT")

        diff = expected_pay - actual_pay
        if diff != 0:
            confidence = "medium" if confidence == "high" else confidence

        rows.append(
            {
                "worker_id": worker_id,
                "worker_name": worker_name,
                "shift_start": str(shift_date),
                "shift_end": str(shift_date),
                "hours_worked": hours,
                "expected_pay": int(expected_pay),
                "actual_pay": int(actual_pay),
                "difference": int(diff),
                "needs_manual_review": bool(reasons or diff != 0),
                "review_reason": ",".join(reasons),
                "confidence_level": confidence,
            }
        )

    reconciled = pd.DataFrame(rows)
    os.makedirs(output_dir, exist_ok=True)
    reconciled.to_csv(os.path.join(output_dir, "reconciled_output.csv"), index=False)
    return reconciled


if __name__ == "__main__":
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    data_dir = os.path.join(base_dir, "data")
    run_pipeline(data_dir, data_dir)
