from dataclasses import dataclass
from typing import Optional

import pandas as pd
from thefuzz import fuzz

from cleaner import clean_name, clean_phone


@dataclass
class IdentityResult:
    worker_id: Optional[str]
    confidence: str
    reason: str
    score: int


class IdentityResolver:
    def __init__(self, workers_df: pd.DataFrame):
        self.workers = workers_df.copy()
        self.workers["clean_phone"] = self.workers["phone"].apply(clean_phone)
        self.workers["clean_name"] = self.workers["name"].apply(clean_name)

    def resolve(self, phone: object, name: object) -> IdentityResult:
        c_phone = clean_phone(phone)
        c_name = clean_name(name)

        if c_phone:
            by_phone = self.workers[self.workers["clean_phone"] == c_phone]
            if len(by_phone) == 1:
                return IdentityResult(by_phone.iloc[0]["worker_id"], "high", "EXACT_PHONE_MATCH", 100)
            if len(by_phone) > 1:
                return IdentityResult(None, "low", "MULTIPLE_POSSIBLE_WORKERS", 40)

        if c_name:
            self.workers["name_score"] = self.workers["clean_name"].apply(
                lambda n: fuzz.token_sort_ratio(c_name, n) if isinstance(n, str) else 0
            )
            top = self.workers.sort_values("name_score", ascending=False).head(2)
            if top.empty or top.iloc[0]["name_score"] < 78:
                return IdentityResult(None, "low", "NO_MATCH_FOUND", int(top.iloc[0]["name_score"]) if len(top) else 0)
            if len(top) > 1 and abs(int(top.iloc[0]["name_score"]) - int(top.iloc[1]["name_score"])) < 5:
                return IdentityResult(None, "low", "MULTIPLE_POSSIBLE_WORKERS", int(top.iloc[0]["name_score"]))

            score = int(top.iloc[0]["name_score"])
            conf = "high" if score >= 92 else "medium"
            reason = "FUZZY_NAME_MATCH"
            return IdentityResult(top.iloc[0]["worker_id"], conf, reason, score)

        return IdentityResult(None, "low", "NO_MATCH_FOUND", 0)
