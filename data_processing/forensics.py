import pandas as pd
import json
import os

def generate_forensics_report(reconciled_df, output_dir):
    report = {
        "summary": {},
        "root_causes": {},
        "confidence": {},
        "recommendations": []
    }
    
    report["summary"]["total_owed_paise"] = int(reconciled_df[reconciled_df['difference'] > 0]['difference'].sum())
    report["summary"]["total_overpaid_paise"] = int(abs(reconciled_df[reconciled_df['difference'] < 0]['difference'].sum()))
    report["summary"]["total_affected_workers"] = int(reconciled_df[reconciled_df['needs_manual_review'] == True]['worker_id'].nunique())
    report["summary"]["total_discrepancies"] = int(reconciled_df['needs_manual_review'].sum())
    
    # Root causes analysis
    reasons_flat = []
    for r in reconciled_df['review_reason'].dropna():
        if r:
            reasons_flat.extend(r.split(", "))
            
    from collections import Counter
    rc_counts = Counter(reasons_flat)
    report["root_causes"] = dict(rc_counts)
    
    # Confidence (High if NO_MATCH_FOUND is 0, etc.)
    # We can assign confidence per row.
    
    # Recommendations based on root causes
    recs = []
    if "NO_MATCHING_WAGE_RATE" in rc_counts or "AMBIGUOUS_WAGE_RATE" in rc_counts:
        recs.append("Wage Rates: Ensure no overlapping dates and complete coverage in wage_rates.csv.")
    if "NO_MATCH_FOUND" in rc_counts or "MULTIPLE_POSSIBLE_WORKERS_NAME" in rc_counts:
        recs.append("Identity: Enforce standardized 10-digit phone number entry in supervisor app.")
    if "TIMEZONE_INCONSISTENCY" in rc_counts: # If we had checked it explicitly
        recs.append("Timezones: All devices must submit timestamps in UTC or IST explicitly.")
        
    report["recommendations"] = recs
    
    with open(os.path.join(output_dir, 'forensics.json'), 'w') as f:
        json.dump(report, f, indent=2)
        
    return report

if __name__ == "__main__":
    df = pd.read_csv('../data/reconciled_output.csv')
    generate_forensics_report(df, '../data')
