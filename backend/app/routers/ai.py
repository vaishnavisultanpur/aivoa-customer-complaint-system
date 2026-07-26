from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.document_parser import extract_text_from_upload
from app.agent.graph import run_complaint_pipeline
from app.agent.groq_client import call_text
from app import schemas

router = APIRouter(prefix="/api/ai", tags=["ai"])

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB, matches the reference UI


@router.post("/extract", response_model=schemas.ExtractionResponse)
async def extract_complaint(
    file: UploadFile | None = File(default=None),
    text: str | None = Form(default=None),
    db: Session = Depends(get_db),
):
    if file is not None:
        content = await file.read()
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=413, detail="File exceeds 10MB limit")
        raw_text = extract_text_from_upload(file.filename, content)
    elif text:
        raw_text = text
    else:
        raise HTTPException(status_code=400, detail="Provide either a file or pasted text")

    if not raw_text.strip():
        raise HTTPException(status_code=422, detail="Could not extract any text from the input")

    result = run_complaint_pipeline(raw_text, db_session=db)

    return schemas.ExtractionResponse(
        fields=schemas.ComplaintBase(**result["fields"]),
        completeness_score=result["completeness_score"],
        missing_fields=result["missing_fields"],
        risk_classification=result["risk_classification"],
        risk_rationale=result["risk_rationale"],
        ai_summary=result["ai_summary"],
        possible_duplicate_id=result.get("possible_duplicate_id"),
        possible_duplicate_reason=result.get("possible_duplicate_reason"),
    )


@router.post("/extract-text", response_model=schemas.ExtractionResponse)
def extract_complaint_from_text(payload: schemas.ExtractionRequest, db: Session = Depends(get_db)):
    """Same as /extract but pure JSON body - handy for curl/testing without multipart."""
    if not payload.text.strip():
        raise HTTPException(status_code=422, detail="text is empty")

    result = run_complaint_pipeline(payload.text, db_session=db)

    return schemas.ExtractionResponse(
        fields=schemas.ComplaintBase(**result["fields"]),
        completeness_score=result["completeness_score"],
        missing_fields=result["missing_fields"],
        risk_classification=result["risk_classification"],
        risk_rationale=result["risk_rationale"],
        ai_summary=result["ai_summary"],
        possible_duplicate_id=result.get("possible_duplicate_id"),
        possible_duplicate_reason=result.get("possible_duplicate_reason"),
    )


CHAT_SYSTEM_PROMPT = """You are the AI Copilot embedded in a pharmaceutical QA complaint
intake tool. Answer the user's question about the complaint currently on screen. Be concise,
factual, and grounded only in the complaint context provided. If asked something the context
can't answer, say so plainly instead of guessing."""


@router.post("/chat", response_model=schemas.ChatResponse)
def chat(payload: schemas.ChatRequest):
    context_str = str(payload.complaint_context) if payload.complaint_context else "No complaint loaded yet."
    user_prompt = f"Complaint context:\n{context_str}\n\nQuestion: {payload.message}"
    reply = call_text(CHAT_SYSTEM_PROMPT, user_prompt)
    return schemas.ChatResponse(reply=reply.strip())
