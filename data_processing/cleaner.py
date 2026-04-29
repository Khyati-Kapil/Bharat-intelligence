import pandas as pd
import re

def clean_phone(phone_str):
    if pd.isna(phone_str):
        return None
    # Remove all non-numeric characters
    cleaned = re.sub(r'\D', '', str(phone_str))
    # Take the last 10 digits
    if len(cleaned) >= 10:
        return cleaned[-10:]
    return cleaned

def clean_name(name_str):
    if pd.isna(name_str):
        return None
    # Lowercase and strip extra whitespace
    return " ".join(str(name_str).lower().split())

def standardize_timestamp(ts):
    # Convert scalar to datetime, handling UTC and converting to Asia/Kolkata
    dt = pd.to_datetime(ts, utc=True)
    if hasattr(dt, 'dt'):
        return dt.dt.tz_convert('Asia/Kolkata')
    return dt.tz_convert('Asia/Kolkata')

def standardize_date(date_val):
    dt = pd.to_datetime(date_val)
    if hasattr(dt, 'dt'):
        return dt.dt.date
    return dt.date()
