import pandas as pd
from thefuzz import process, fuzz
from .cleaner import clean_phone, clean_name

class IdentityResolver:
    def __init__(self, workers_df):
        self.workers_df = workers_df.copy()
        self.workers_df['clean_phone'] = self.workers_df['phone'].apply(clean_phone)
        self.workers_df['clean_name'] = self.workers_df['name'].apply(clean_name)
        
        # Create lookups
        self.phone_to_id = self.workers_df.dropna(subset=['clean_phone']).set_index('clean_phone')['worker_id'].to_dict()
        
        # Some phones might map to multiple workers, but we'll assume workers.csv is deduplicated or use the first
        # Let's handle MULTIPLE_POSSIBLE_WORKERS if same phone exists for different IDs
        # Group by phone
        self.phone_groups = self.workers_df.dropna(subset=['clean_phone']).groupby('clean_phone')['worker_id'].apply(list).to_dict()
        
        # Name lookup (exact)
        self.name_groups = self.workers_df.dropna(subset=['clean_name']).groupby('clean_name')['worker_id'].apply(list).to_dict()
        
        # List of all clean names and their IDs for fuzzy matching
        self.all_clean_names = self.workers_df.dropna(subset=['clean_name'])[['clean_name', 'worker_id']].to_dict('records')
        self.name_choices = [x['clean_name'] for x in self.all_clean_names]

    def resolve(self, phone, name):
        """
        Returns (worker_id, resolution_reason)
        """
        c_phone = clean_phone(phone)
        c_name = clean_name(name)
        
        if c_phone in self.phone_groups:
            ids = self.phone_groups[c_phone]
            if len(ids) == 1:
                return ids[0], "EXACT_PHONE_MATCH"
            else:
                return None, "MULTIPLE_POSSIBLE_WORKERS_PHONE"
                
        if c_name in self.name_groups:
            ids = self.name_groups[c_name]
            if len(ids) == 1:
                return ids[0], "EXACT_NAME_MATCH"
            else:
                return None, "MULTIPLE_POSSIBLE_WORKERS_NAME"
                
        if c_name:
            # Fuzzy match
            result = process.extractOne(c_name, self.name_choices, scorer=fuzz.token_sort_ratio)
            if result:
                match_name, score = result[0], result[1]
                if score >= 85: # Threshold
                    # Find id for this match_name
                    ids = self.name_groups[match_name]
                    if len(ids) == 1:
                        return ids[0], f"FUZZY_NAME_MATCH_{score}"
                    else:
                        return None, "MULTIPLE_POSSIBLE_WORKERS_FUZZY"
        
        return None, "NO_MATCH_FOUND"
