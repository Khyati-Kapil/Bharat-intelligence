from dataclasses import dataclass
from typing import Optional

import pandas as pd

from cleaner import money_to_paise


@dataclass
class WageResult:
    rate_paise: Optional[int]
    reason: Optional[str]


class WageCalculator:
    def __init__(self, wage_df: pd.DataFrame):
        self.wages = wage_df.copy()
        self.wages["effective_from"] = pd.to_datetime(self.wages["effective_from"], errors="coerce").dt.date
        self.wages["effective_to"] = pd.to_datetime(self.wages["effective_to"], errors="coerce").dt.date
        self.wages["effective_to"] = self.wages["effective_to"].fillna(pd.to_datetime("2099-12-31").date())
        self.wages["rate_paise"] = self.wages["hourly_rate_inr"].apply(money_to_paise)

    def get_rate(self, role: str, state: str, seniority: str, shift_date) -> WageResult:
        subset = self.wages[
            (self.wages["role"] == role)
            & (self.wages["state"] == state)
            & (self.wages["seniority"] == seniority)
            & (self.wages["effective_from"] <= shift_date)
            & (self.wages["effective_to"] >= shift_date)
        ]
        if subset.empty:
            return WageResult(None, "NO_MATCHING_WAGE_RATE")
        if len(subset) > 1:
            return WageResult(None, "AMBIGUOUS_WAGE_RATE")
        return WageResult(int(subset.iloc[0]["rate_paise"]), None)
