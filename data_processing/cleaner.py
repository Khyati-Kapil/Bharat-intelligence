import re
import unicodedata
from typing import Optional, Tuple

import pandas as pd

IST_TZ = "Asia/Kolkata"


def clean_phone(phone_str: object) -> Optional[str]:
    if pd.isna(phone_str):
        return None
    digits = re.sub(r"\D", "", str(phone_str))
    if not digits:
        return None
    # Indian mobiles should be 10 digits; keep right-most digits for country-code noise.
    if len(digits) >= 10:
        return digits[-10:]
    return digits


def clean_name(name_str: object) -> Optional[str]:
    if pd.isna(name_str):
        return None
    text = unicodedata.normalize("NFKD", str(name_str)).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-zA-Z0-9\s]", " ", text).lower()
    text = " ".join(text.split())
    return text or None


def parse_timestamp(value: object, default_tz: str = IST_TZ) -> Tuple[pd.Timestamp, bool]:
    """Return (timestamp_ist, had_explicit_tz)."""
    if pd.isna(value):
        return pd.NaT, False
    raw = str(value).strip()
    had_tz = bool(re.search(r"([zZ]|[+\-]\d{2}:?\d{2})$", raw))
    dt = pd.to_datetime(raw, errors="coerce", utc=False)
    if pd.isna(dt):
        return pd.NaT, had_tz
    if getattr(dt, "tzinfo", None) is None:
        dt = dt.tz_localize(default_tz)
    return dt.tz_convert(IST_TZ), had_tz


def to_date(value: object):
    dt = pd.to_datetime(value, errors="coerce")
    if pd.isna(dt):
        return None
    return dt.date()


def money_to_paise(value: object) -> Optional[int]:
    if pd.isna(value):
        return None
    amt = float(value)
    # Heuristic: values below 10000 are likely rupees; larger likely already paise.
    return int(round(amt * 100)) if abs(amt) < 10000 else int(round(amt))
