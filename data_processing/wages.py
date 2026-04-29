import pandas as pd
from .cleaner import standardize_date

class WageCalculator:
    def __init__(self, wages_df):
        self.wages_df = wages_df.copy()
        self.wages_df['effective_from'] = pd.to_datetime(self.wages_df['effective_from']).dt.date
        # Handle empty effective_to by replacing with a date far in the future
        self.wages_df['effective_to'] = pd.to_datetime(self.wages_df['effective_to']).dt.date
        self.wages_df['effective_to'] = self.wages_df['effective_to'].fillna(pd.to_datetime('2099-12-31').date())

    def get_rate(self, role, state, seniority, shift_date):
        """
        Returns (rate_in_paise, error_string)
        """
        # Filter matching role, state, seniority
        mask = (
            (self.wages_df['role'] == role) &
            (self.wages_df['state'] == state) &
            (self.wages_df['seniority'] == seniority) &
            (self.wages_df['effective_from'] <= shift_date) &
            (self.wages_df['effective_to'] >= shift_date)
        )
        
        matches = self.wages_df[mask]
        
        if len(matches) == 0:
            return None, "NO_MATCHING_WAGE_RATE"
        if len(matches) > 1:
            return None, "AMBIGUOUS_WAGE_RATE"
            
        rate_inr = matches.iloc[0]['hourly_rate_inr']
        # Convert INR to paise
        return int(rate_inr * 100), None
