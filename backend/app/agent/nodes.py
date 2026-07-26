"""Individual LangGraph node implementations.

Each node takes the shared ComplaintState dict, does one focused job, and
returns the fields it updates. Keeping the LLM calls one-job-per-node
mirrors how the demo video's pipeline hands the document down a chain of
specialists (extract -> validate -> assess -> summarize) instead of asking
one giant prompt to do everything at once.
"""
from typing import TypedDict, Optional, List
from sqlalchemy.orm import Session

from app.agent.groq_client import call_json, call_text
from app import models

REQUIRED_FIELDS = [
    "complaint_source",
    "customer_name",
    "product_name",
    "batch_lot_number",
    "manufacturing_date",
    "expiry_date",
    "quantity_affected",
    "complaint_type",
    "complaint_date",
    "detailed_description",
]


class ComplaintState(TypedDict, total=False):
    raw_text: str
    db_session: Optional[Session]
    fields: dict
    completeness_score: float
    missing_fields: List[str]
    risk_classification: str
    risk_rationale: str
    ai_summary: str
    possible_duplicate_id: Optional[str]
    possible_duplicate_reason: Optional[str]


EXTRACTION_SYSTEM_PROMPT = """You are a data-extraction engine for a pharmaceutical Quality
Management System (QMS) customer complaint intake form. Extract structured fields from the
raw complaint text (an email, letter, or report). Only use information present in the text -
never invent values. If a field is not mentioned, set it to null.

Respond ONLY with a JSON object with exactly these keys:
{
  "complaint_source": string|null,       // e.g. "Email", "Phone Call", "Distributor Portal"
  "customer_name": string|null,
  "product_name": string|null,
  "product_strength_grade": string|null, // e.g. "500mg Tablets", "API Grade A"
  "batch_lot_number": string|null,
  "manufacturing_date": string|null,     // ISO format YYYY-MM-DD if determinable
  "expiry_date": string|null,            // ISO format YYYY-MM-DD if determinable
  "quantity_affected": number|null,      // in kg, numeric only
  "complaint_type": string|null,         // e.g. "Physical Defect", "Discoloration", "Packaging", "Efficacy", "Contamination"
  "complaint_date": string|null,         // ISO format YYYY-MM-DD if determinable
  "detailed_description": string|null    // 2-4 sentence factual summary of what the customer reported
}"""


def extract_fields_node(state: ComplaintState) -> ComplaintState:
    result = call_json(EXTRACTION_SYSTEM_PROMPT, state["raw_text"])
    return {"fields": result}


COMPLETENESS_SYSTEM_PROMPT = """You are a QA reviewer checking whether a pharmaceutical
complaint record has enough information to proceed to investigation. Given the extracted
JSON fields, identify which of the required fields are still missing or null, and give a
completeness score from 0 to 100 (percentage of required fields that are populated).

Respond ONLY with JSON: {"completeness_score": number, "missing_fields": [list of field names]}"""


def completeness_check_node(state: ComplaintState) -> ComplaintState:
    fields = state["fields"]
    missing = [f for f in REQUIRED_FIELDS if not fields.get(f)]
    score = round(100 * (len(REQUIRED_FIELDS) - len(missing)) / len(REQUIRED_FIELDS), 1)
    return {"completeness_score": score, "missing_fields": missing}


RISK_SYSTEM_PROMPT = """You are a pharmaceutical QA risk classifier following ICH Q9 quality
risk management principles. Given a customer complaint's extracted fields, classify the risk
as one of: "Critical", "Major", "Minor". Consider patient safety impact, whether the complaint
type suggests contamination/mislabeling/efficacy failure (higher risk) vs cosmetic/packaging
issues (lower risk), and quantity of product affected.

Respond ONLY with JSON: {"risk_classification": "Critical"|"Major"|"Minor", "risk_rationale": "one or two sentence justification", "priority": "High"|"Medium"|"Low"}"""


def risk_classification_node(state: ComplaintState) -> ComplaintState:
    result = call_json(RISK_SYSTEM_PROMPT, str(state["fields"]))
    fields = dict(state["fields"])
    fields["priority"] = result.get("priority")
    fields["initial_severity"] = result.get("risk_classification")
    return {
        "risk_classification": result.get("risk_classification"),
        "risk_rationale": result.get("risk_rationale"),
        "fields": fields,
    }


SUMMARY_SYSTEM_PROMPT = """You are drafting a one-paragraph executive summary of a
pharmaceutical customer complaint for a QA manager's morning triage review. Be factual,
concise (2-3 sentences), and lead with the product and the core issue."""


def summarize_node(state: ComplaintState) -> ComplaintState:
    summary = call_text(SUMMARY_SYSTEM_PROMPT, str(state["fields"]))
    return {"ai_summary": summary.strip()}


def duplicate_check_node(state: ComplaintState) -> ComplaintState:
    """Cheap heuristic duplicate detection: same product + same batch/lot
    number already logged in the DB. Kept out of the LLM to save a call and
    because exact-key matching is more reliable than semantic matching here."""
    db: Optional[Session] = state.get("db_session")
    fields = state["fields"]
    batch = fields.get("batch_lot_number")
    product = fields.get("product_name")

    if not db or not batch or not product:
        return {"possible_duplicate_id": None, "possible_duplicate_reason": None}

    existing = (
        db.query(models.Complaint)
        .filter(
            models.Complaint.batch_lot_number == batch,
            models.Complaint.product_name == product,
        )
        .first()
    )
    if existing:
        return {
            "possible_duplicate_id": str(existing.id),
            "possible_duplicate_reason": (
                f"An existing complaint for product '{product}', batch '{batch}' "
                f"was already logged on {existing.created_at.date()}."
            ),
        }
    return {"possible_duplicate_id": None, "possible_duplicate_reason": None}
