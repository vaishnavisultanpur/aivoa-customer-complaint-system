import uuid
from datetime import datetime

from sqlalchemy import Column, String, Text, DateTime, Float, JSON
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # 1. Origin & customer
    complaint_source = Column(String, nullable=True)
    customer_name = Column(String, nullable=True)

    # 2. Product & batch
    product_name = Column(String, nullable=True)
    product_strength_grade = Column(String, nullable=True)
    batch_lot_number = Column(String, nullable=True)
    manufacturing_date = Column(String, nullable=True)
    expiry_date = Column(String, nullable=True)
    quantity_affected = Column(Float, nullable=True)

    # 3. Complaint details
    complaint_type = Column(String, nullable=True)
    complaint_date = Column(String, nullable=True)
    detailed_description = Column(Text, nullable=True)

    # 4. Initial assessment
    initial_severity = Column(String, nullable=True)
    priority = Column(String, nullable=True)

    # AI copilot outputs
    completeness_score = Column(Float, nullable=True)
    missing_fields = Column(JSON, nullable=True)
    risk_classification = Column(String, nullable=True)
    risk_rationale = Column(Text, nullable=True)
    ai_summary = Column(Text, nullable=True)
    duplicate_of = Column(UUID(as_uuid=True), nullable=True)

    status = Column(String, default="Pending Triage")
    raw_source_text = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
