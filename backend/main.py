import io
import os
import pickle
from dotenv import load_dotenv

load_dotenv()
import pandas as pd
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import uuid

from fairscan.scan import scan
from fairscan.audit import FairnessAuditor
from fairscan.mitigate import get_strategy
from fairscan.report import ReportGenerator
from fairscan.monitor import run_audit_snapshot

from . import models, schemas, auth, database
from .database import engine, get_db

# Create database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="FairScan AI API")

# CORS Middleware
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def catch_exceptions_middleware(request, call_next):
    try:
        return await call_next(request)
    except Exception as e:
        import traceback
        error_msg = f"Global Exception: {str(e)}\n{traceback.format_exc()}"
        print(error_msg)
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=500,
            content={"detail": error_msg},
            headers={
                "Access-Control-Allow-Origin": "http://localhost:5174",
                "Access-Control-Allow-Credentials": "true"
            }
        )

@app.post("/token", response_model=schemas.Token)
async def login_for_access_token(username: str = Form(...), password: str = Form(...)):
    # For demonstration, any password works. In real app, verify against DB.
    access_token = auth.create_access_token(data={"sub": username})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/scan")
async def run_scan(
    file: UploadFile = File(...),
    sensitive_cols: str = Form(...), # JSON string or comma-separated
    label_col: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: schemas.TokenData = Depends(auth.get_current_user)
):
    try:
        df = pd.read_csv(file.file)
        cols = [c.strip() for c in sensitive_cols.split(",")]
        
        report = scan(df, cols, label_col)
        
        # Save to DB
        record = models.AuditRecord(
            record_type="SCAN",
            dataset_name=file.filename,
            parameters={"sensitive_cols": cols, "label_col": label_col},
            results=report.__dict__ if hasattr(report, "__dict__") else report,
            status="SUCCESS"
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        
        return record.results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/audit")
async def run_audit(
    file: UploadFile = File(...),
    model_file: UploadFile = File(...),
    y_true_col: str = Form(...),
    sensitive_cols: str = Form(...),
    metrics: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: schemas.TokenData = Depends(auth.get_current_user)
):
    print(f"DEBUG: /audit started for user {current_user.username}")
    try:
        print(f"DEBUG: Reading CSV file: {file.filename}")
        df = pd.read_csv(file.file)
        print(f"DEBUG: CSV read successful. Shape: {df.shape}")
        
        print(f"DEBUG: Loading model file: {model_file.filename}")
        model = pickle.load(model_file.file)
        print(f"DEBUG: Model loaded successfully: {type(model)}")
        
        # Generate predictions
        X = df.drop(columns=[y_true_col])
        if "prediction" not in df.columns:
            print("DEBUG: Generating predictions...")
            # Create a copy for prediction and encode non-numeric columns
            X_encoded = X.copy()
            for col in X_encoded.select_dtypes(include=['object']).columns:
                from sklearn.preprocessing import LabelEncoder
                X_encoded[col] = LabelEncoder().fit_transform(X_encoded[col].astype(str))
            
            df["prediction"] = model.predict(X_encoded)
            print("DEBUG: Predictions generated.")
        
        cols = [c.strip() for c in sensitive_cols.split(",")]
        print(f"DEBUG: Sensitive columns: {cols}")
        
        auditor = FairnessAuditor(
            df,
            label_col=y_true_col,
            prediction_col="prediction",
            protected_attributes=cols
        )
        
        # Simple group value inference
        group_map = {}
        for col in cols:
            unique_vals = df[col].unique()
            if len(unique_vals) >= 2:
                group_map[col] = (unique_vals[0], unique_vals[1])
            elif len(unique_vals) == 1:
                raise ValueError(f"Attribute '{col}' has only one value.")
                
        print("DEBUG: Running auditor...")
        reports = auditor.run(group_map)
        results = [r.to_dict() for r in reports]
        print("DEBUG: Audit complete.")
        
        record = models.AuditRecord(
            record_type="AUDIT",
            dataset_name=file.filename,
            parameters={
                "y_true_col": y_true_col, 
                "sensitive_cols": cols,
                "metrics": metrics
            },
            results=results,
            status="SUCCESS"
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        print("DEBUG: Record saved to DB.")
        
        return results
    except Exception as e:
        print(f"DEBUG: ERROR OCCURRED: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Audit failed: {str(e)}")
    
    record = models.AuditRecord(
        record_type="AUDIT",
        dataset_name=file.filename,
        parameters={
            "y_true_col": y_true_col, 
            "sensitive_cols": cols,
            "metrics": metrics
        },
        results=results,
        status="SUCCESS"
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    
    return results

@app.post("/mitigate")
async def run_mitigate(
    file: UploadFile = File(...),
    model_file: UploadFile = File(...),
    y_true_col: str = Form(...),
    sensitive_cols: str = Form(...),
    strategy_name: str = Form(...),
    db: Session = Depends(get_db),
    current_user: schemas.TokenData = Depends(auth.get_current_user)
):
    print(f"DEBUG: /mitigate started for user {current_user.username} (strategy: {strategy_name})")
    try:
        df = pd.read_csv(file.file)
        model = pickle.load(model_file.file)
        
        # Initial Audit
        X = df.drop(columns=[y_true_col])
        
        # Encode categorical features for prediction
        X_encoded = X.copy()
        for col in X_encoded.select_dtypes(include=['object']).columns:
            from sklearn.preprocessing import LabelEncoder
            X_encoded[col] = LabelEncoder().fit_transform(X_encoded[col].astype(str))
            
        df["prediction"] = model.predict(X_encoded)
        if hasattr(model, "predict_proba"):
             df["score"] = model.predict_proba(X_encoded)[:, 1]
        
        cols = [c.strip() for c in sensitive_cols.split(",")]
        
        # Pick first sensitive col for mitigation for simplicity
        target_col = cols[0]
        unique_vals = df[target_col].unique()
        if len(unique_vals) < 2:
            raise ValueError(f"Attribute '{target_col}' must have at least 2 unique values.")
            
        priv = unique_vals[0]
        unpriv = unique_vals[1]
        
        print(f"DEBUG: Running mitigation strategy: {strategy_name}")
        StrategyClass = get_strategy(strategy_name)
        
        # Instantiate strategy
        if strategy_name == "reweigher":
            strategy = StrategyClass(label_col=y_true_col, protected_col=target_col, privileged_value=priv)
        elif strategy_name == "threshold_optimizer":
            strategy = StrategyClass(label_col=y_true_col, score_col="score", protected_col=target_col)
        else:
            raise HTTPException(status_code=400, detail="Unsupported strategy")

        strategy.fit(df)
        mitigated_df = strategy.transform(df)
        
        # Re-audit
        pred_col = "_mitigated_prediction" if strategy_name == "threshold_optimizer" else "prediction"
        
        auditor_before = FairnessAuditor(df, label_col=y_true_col, prediction_col="prediction", protected_attributes=[target_col])
        auditor_after = FairnessAuditor(mitigated_df, label_col=y_true_col, prediction_col=pred_col, protected_attributes=[target_col])
        
        group_map = {target_col: (priv, unpriv)}
        report_before = auditor_before.run(group_map)[0].to_dict()
        report_after = auditor_after.run(group_map)[0].to_dict()
        
        results = {
            "before": report_before,
            "after": report_after,
            "strategy": strategy_name
        }
        
        return results
    except Exception as e:
        print(f"DEBUG: MITIGATE ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Mitigation failed: {str(e)}")
    
    record = models.AuditRecord(
        record_type="MITIGATE",
        dataset_name=file.filename,
        parameters={"strategy": strategy_name, "target_col": target_col},
        results=results,
        status="SUCCESS"
    )
    db.add(record)
    db.commit()
    
    return results

@app.get("/report/{audit_id}")
async def get_report(
    audit_id: str, 
    format: str = "html", 
    db: Session = Depends(get_db)
):
    record = db.query(models.AuditRecord).filter(models.AuditRecord.id == audit_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Audit not found")
    
    # We need to reconstruct AuditReport objects from dicts for the generator
    # Or modify ReportGenerator to accept dicts. 
    # The fairscan.report.ReportGenerator currently takes AuditReport objects.
    
    # For now, let's use a temporary directory for reports
    report_gen = ReportGenerator(output_dir="/tmp/reports")
    
    # This is a bit tricky because render_html expects AuditReport objects.
    # I'll mock them or pass the data as needed.
    # Since I don't want to change fairscan code yet, I'll use a simple mock.
    class MockReport:
        def __init__(self, data):
            self.data = data
        def to_dict(self):
            return self.data

    reports = [MockReport(r) for r in record.results] if isinstance(record.results, list) else [MockReport(record.results)]

    if format == "pdf":
        path = report_gen.render_pdf(reports, report_name=str(record.id))
        return StreamingResponse(open(path, "rb"), media_type="application/pdf")
    else:
        path = report_gen.render_html(reports, report_name=str(record.id))
        return StreamingResponse(open(path, "rb"), media_type="text/html")

@app.post("/monitor/watch")
async def watch_endpoint(
    dataset_path: str = Form(...),
    label_col: str = Form(...),
    prediction_col: str = Form(...),
    sensitive_cols: str = Form(...),
    current_user: schemas.TokenData = Depends(auth.get_current_user)
):
    cols = [c.strip() for c in sensitive_cols.split(",")]
    # Simple group map inference
    # In a real app, you'd want more control here.
    group_map = {c: [1, 0] for c in cols} 
    
    task = run_audit_snapshot.delay(
        dataset_path=dataset_path,
        label_col=label_col,
        prediction_col=prediction_col,
        protected_attributes=cols,
        group_map=group_map
    )
    
    return {"task_id": task.id, "status": "PENDING"}

@app.post("/explain/{audit_id}")
async def explain_audit(
    audit_id: str,
    db: Session = Depends(get_db),
    current_user: schemas.TokenData = Depends(auth.get_current_user)
):
    record = db.query(models.AuditRecord).filter(models.AuditRecord.id == audit_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Audit not found")
    
    report_gen = ReportGenerator()
    # record.results is already a list of dicts or a dict
    results = record.results if isinstance(record.results, list) else [record.results]
    summary = report_gen._generate_executive_summary(results)
    
    return {"explanation": summary}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
