import json
import os
from collections import Counter

import pandas as pd


def generate_forensics_report(reconciled_df: pd.DataFrame, output_dir: str):
    reasons = []
    for r in reconciled_df["review_reason"].fillna(""):
        reasons.extend([x for x in r.split(",") if x])

    owed = reconciled_df[reconciled_df["difference"] > 0]
    overpaid = reconciled_df[reconciled_df["difference"] < 0]

    report = {
        "summary": {
            "total_owed_paise": int(owed["difference"].sum()),
            "total_overpaid_paise": int(abs(overpaid["difference"].sum())),
            "discrepancy_count": int((reconciled_df["difference"] != 0).sum()),
            "total_affected_workers": int(reconciled_df[reconciled_df["needs_manual_review"]]["worker_id"].nunique()),
        },
        "workers_owed": (
            owed.groupby(["worker_id", "worker_name"], dropna=False)["difference"]
            .sum()
            .reset_index()
            .rename(columns={"difference": "owed_paise"})
            .to_dict("records")
        ),
        "root_causes": dict(Counter(reasons)),
    }

    with open(os.path.join(output_dir, "forensics.json"), "w") as f:
        json.dump(report, f, indent=2)

    return report


if __name__ == "__main__":
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    data_dir = os.path.join(base_dir, "data")
    df = pd.read_csv(os.path.join(data_dir, "reconciled_output.csv"))
    generate_forensics_report(df, data_dir)
