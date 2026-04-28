import pytest
import pandas as pd
from fairscan.scan import scan
from fairscan.audit import FairnessAuditor

def test_scan_logic():
    df = pd.DataFrame({
        "gender": ["M", "F", "M", "F"],
        "label": [1, 0, 1, 0]
    })
    report = scan(df, sensitive_cols=["gender"])
    assert report.health_score > 0
    assert "gender" in report.representation

def test_auditor_logic():
    df = pd.DataFrame({
        "gender": ["M", "F", "M", "F"],
        "label": [1, 1, 0, 0],
        "prediction": [1, 0, 1, 0]
    })
    # Fixed: added protected_attributes
    auditor = FairnessAuditor(
        df, 
        label_col="label", 
        prediction_col="prediction", 
        protected_attributes=["gender"]
    )
    results = auditor.run({"gender": ("M", "F")})
    assert len(results) > 0
    assert results[0].attribute == "gender"
