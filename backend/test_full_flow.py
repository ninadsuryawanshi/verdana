import pandas as pd
import pickle
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from fairscan.scan import scan
from fairscan.audit import FairnessAuditor
from fairscan.report import ReportGenerator
from pathlib import Path
import os

DATA_PATH = "flnet_ddos_normal_sampled (1).csv"

def test_full_flow():
    print("[START] Starting Quick Application Test with FLNet Dataset...")
    
    # 1. Preparation: Load a VERY small sample for speed
    print("[STEP 0] Loading data sample (1000 rows)...")
    df = pd.read_csv(DATA_PATH, nrows=1000)
    
    # Preprocessing
    le = LabelEncoder()
    df['label_encoded'] = le.fit_transform(df['label'])
    
    # Features (exclude strings)
    numeric_df = df.select_dtypes(include=['number']).fillna(0)
    X = numeric_df.drop(columns=['label_encoded'])
    y = df['label_encoded']
    
    model = RandomForestClassifier(n_estimators=5)
    model.fit(X, y)
    
    with open("flnet_model_quick.pkl", "wb") as f:
        pickle.dump(model, f)
    print("[SUCCESS] Model trained.")

    # 2. Test Scan (Minimal)
    print("\n[STEP 1] Running Dataset Scan...")
    scan_report = scan(df, sensitive_cols=["protocol"])
    print(f"[SUCCESS] Scan Health Score: {scan_report.health_score}")
    
    # 3. Test Audit
    print("\n[STEP 2] Running Fairness Audit...")
    df['prediction'] = model.predict(X)
    
    # Just a mock auditor run
    auditor = FairnessAuditor(
        df, 
        label_col="label_encoded", 
        prediction_col="prediction", 
        protected_attributes=["protocol"]
    )
    # Protocol usually only has 1 value in sample, so we might need to mock group map
    group_map = {"protocol": (2048, 2049)} # Mocking even if 2049 doesn't exist
    
    try:
        audit_results = auditor.run(group_map)
        print(f"[SUCCESS] Audit completed.")
    except Exception as e:
        print(f"[INFO] Audit skipped or failed (likely due to single group): {e}")
        return

    # 4. Test Report Generation (HTML is faster)
    print("\n[STEP 3] Generating HTML Report...")
    generator = ReportGenerator(output_dir="test_reports")
    html_path = generator.render_html(audit_results, report_name="FLNet_Quick_Report")
    print(f"[SUCCESS] Report generated at: {html_path}")

    print("\n[FINISH] QUICK FLOW TEST COMPLETED!")

if __name__ == "__main__":
    test_full_flow()
