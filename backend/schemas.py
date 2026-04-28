from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

class ScanRequest(BaseModel):
    sensitive_cols: List[str]
    label_col: Optional[str] = None

class AuditRequest(BaseModel):
    label_col: str
    prediction_col: str
    protected_attributes: List[str]
    thresholds: Optional[Dict[str, float]] = None

class MitigateRequest(AuditRequest):
    strategy: str

class AuditRecordSchema(BaseModel):
    id: UUID
    timestamp: datetime
    record_type: str
    dataset_name: Optional[str]
    results: Any
    status: str

    class Config:
        from_attributes = True
