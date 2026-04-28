import datetime
import uuid
from sqlalchemy import Column, String, DateTime, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from .database import Base

class AuditRecord(Base):
    __tablename__ = "audit_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    record_type = Column(String)  # SCAN, AUDIT, MITIGATE
    dataset_name = Column(String, nullable=True)
    parameters = Column(JSON)
    results = Column(JSON)
    html_report_path = Column(String, nullable=True)
    pdf_report_path = Column(String, nullable=True)
    status = Column(String, default="SUCCESS")
