"""Lightweight text extraction from uploaded complaint documents.
Per the assignment brief, production-grade OCR/parsing isn't required -
this covers the common formats a QA inbox would receive: PDF, DOCX, TXT, EML.
"""
import email
from email import policy
from io import BytesIO

from pypdf import PdfReader
from docx import Document


def extract_text_from_upload(filename: str, content: bytes) -> str:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if ext == "pdf":
        reader = PdfReader(BytesIO(content))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    if ext == "docx":
        doc = Document(BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs)

    if ext == "eml":
        msg = email.message_from_bytes(content, policy=policy.default)
        subject = msg.get("subject", "")
        sender = msg.get("from", "")
        body = msg.get_body(preferencelist=("plain", "html"))
        body_text = body.get_content() if body else ""
        return f"Subject: {subject}\nFrom: {sender}\n\n{body_text}"

    # txt and anything else: best-effort decode
    return content.decode("utf-8", errors="ignore")
