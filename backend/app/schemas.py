import uuid
from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel, ConfigDict


class ComplaintBase(BaseModel):
    complaint_source: Optional[str] = None
    customer_name: Optional[str] = None
    product_name: Optional[str] = None
    product_strength_grade: Optional[str] = None
    batch_lot_number: Optional[str] = None
    manufacturing_date: Optional[str] = None
    expiry_date: Optional[str] = None
    quantity_affected: Optional[float] = None
    complaint_type: Optional[str] = None
    complaint_date: Optional[str] = None
    detailed_description: Optional[str] = None
    initial_severity: Optional[str] = None
    priority: Optional[str] = None


class ComplaintCreate(ComplaintBase):
    pass


class ComplaintUpdate(ComplaintBase):
    status: Optional[str] = None


class ComplaintOut(ComplaintBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    completeness_score: Optional[float] = None
    missing_fields: Optional[List[str]] = None
    risk_classification: Optional[str] = None
    risk_rationale: Optional[str] = None
    ai_summary: Optional[str] = None
    duplicate_of: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime


class ExtractionRequest(BaseModel):
    text: str


class ExtractionResponse(BaseModel):
    fields: ComplaintBase
    completeness_score: float
    missing_fields: List[str]
    risk_classification: str
    risk_rationale: str
    ai_summary: str
    possible_duplicate_id: Optional[uuid.UUID] = None
    possible_duplicate_reason: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    complaint_context: Optional[dict] = None


class ChatResponse(BaseModel):
    reply: str
