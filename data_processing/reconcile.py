import pandas as pd
import json
import os
from cleaner import standardize_timestamp, standardize_date
from identity import IdentityResolver
from wages import WageCalculator

def run_pipeline(data_dir, output_dir):
    # Load data
    workers_df = pd.read_csv(os.path.join(data_dir, 'workers.csv'))
    logs_df = pd.read_csv(os.path.join(data_dir, 'supervisor_logs.csv'))
    transfers_df = pd.read_csv(os.path.join(data_dir, 'bank_transfers.csv'))
    wages_df = pd.read_csv(os.path.join(data_dir, 'wage_rates.csv'))

    identity_resolver = IdentityResolver(workers_df)
    wage_calculator = WageCalculator(wages_df)

    reconciled_rows = []
    
    # Track which transfers have been used
    used_transfers = set()
    transfers_df['transfer_date'] = standardize_timestamp(transfers_df['transfer_timestamp']).dt.date
    
    # Process each log entry (shift)
    for idx, log in logs_df.iterrows():
        needs_review = False
        reasons = []
        
        # 1. Resolve Identity
        worker_id, id_reason = identity_resolver.resolve(log['worker_phone'], log['worker_name'])
        if not worker_id:
            needs_review = True
            reasons.append(id_reason)
            
        worker_record = workers_df[workers_df['worker_id'] == worker_id].iloc[0] if worker_id else None
        
        # 2. Reconstruct Shift
        shift_date = standardize_date(log['work_date'])
        hours = float(log['hours'])
        
        # 3. Calculate Expected Pay
        expected_pay = 0
        if worker_record is not None:
            rate_paise, wage_error = wage_calculator.get_rate(
                worker_record['role'], 
                worker_record['state'], 
                worker_record['seniority'], 
                shift_date
            )
            if wage_error:
                needs_review = True
                reasons.append(wage_error)
            else:
                expected_pay = int(hours * rate_paise)
                
        # 4. Match Actual Pay (Heuristic: match by date and worker_id)
        actual_pay = 0
        if worker_record is not None:
            # Find transfers for this worker on this date or roughly matching amount
            # For simplicity, we just look for any unused transfer for this resolved worker
            # Note: we need to resolve identity for transfers first! Let's do that for the whole dataframe
            pass

        reconciled_rows.append({
            'log_id': log['log_id'],
            'worker_id': worker_id,
            'worker_name': worker_record['name'] if worker_record is not None else log['worker_name'],
            'shift_start': str(shift_date),
            'shift_end': str(shift_date),
            'hours_worked': hours,
            'expected_pay': expected_pay,
            'actual_pay': 0, # Will update in a second pass
            'difference': 0,
            'needs_manual_review': needs_review,
            'review_reason': ", ".join(reasons) if reasons else ""
        })

    reconciled_df = pd.DataFrame(reconciled_rows)
    
    # Resolve identities for transfers
    transfers_resolved = []
    for idx, t in transfers_df.iterrows():
        t_w_id, t_reason = identity_resolver.resolve(t['worker_phone'], t['worker_name'])
        transfers_resolved.append({
            'utr': t['utr'],
            'worker_id': t_w_id,
            'amount_paise': t['amount_paise'],
            'transfer_date': t['transfer_date'],
            'reason': t_reason
        })
    tr_df = pd.DataFrame(transfers_resolved)

    # Distribute actual pay to reconciled rows
    for w_id in reconciled_df['worker_id'].dropna().unique():
        w_shifts = reconciled_df[reconciled_df['worker_id'] == w_id].sort_values('shift_start')
        w_transfers = tr_df[tr_df['worker_id'] == w_id]
        
        # Simple allocation: sum actual pay, sum expected pay, and just put total on the first row or distribute
        # We will distribute actual pay chronologically to cover expected pay
        total_actual = w_transfers['amount_paise'].sum()
        
        for idx, shift in w_shifts.iterrows():
            exp = shift['expected_pay']
            allocated = min(total_actual, exp)
            reconciled_df.at[idx, 'actual_pay'] = allocated
            reconciled_df.at[idx, 'difference'] = exp - allocated
            total_actual -= allocated
            
            if reconciled_df.at[idx, 'difference'] > 0:
                reconciled_df.at[idx, 'needs_manual_review'] = True
                reasons = reconciled_df.at[idx, 'review_reason']
                reasons = reasons.split(", ") if reasons else []
                reasons.append("UNDERPAID")
                reconciled_df.at[idx, 'review_reason'] = ", ".join(reasons)
                
        # If there's left over actual pay, we could add a dummy row or add it to the last shift
        if total_actual > 0 and len(w_shifts) > 0:
            last_idx = w_shifts.index[-1]
            reconciled_df.at[last_idx, 'actual_pay'] += total_actual
            reconciled_df.at[last_idx, 'difference'] -= total_actual
            reconciled_df.at[last_idx, 'needs_manual_review'] = True
            reasons = reconciled_df.at[last_idx, 'review_reason'].split(", ")
            reasons.append("OVERPAID")
            reconciled_df.at[last_idx, 'review_reason'] = ", ".join(r for r in reasons if r)

    # Save to CSV
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, 'reconciled_output.csv')
    reconciled_df.to_csv(output_path, index=False)
    
    return reconciled_df

if __name__ == "__main__":
    run_pipeline("../data", "../data")
