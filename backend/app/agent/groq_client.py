"""Thin wrapper around the Groq SDK so the rest of the app never touches
the SDK directly. Two models are used per the assignment spec:

- gemma2-9b-it        -> fast structured extraction / classification
- llama-3.3-70b-versatile -> higher quality reasoning for chat / summaries
"""
import json
from groq import Groq

from app.config import get_settings

settings = get_settings()
_client: Groq | None = None


def get_client() -> Groq:
    global _client
    if _client is None:
        _client = Groq(api_key=settings.GROQ_API_KEY)
    return _client


def call_json(system_prompt: str, user_prompt: str, model: str | None = None) -> dict:
    """Call Groq and force a JSON object back. Falls back to a best-effort
    parse if the model wraps the JSON in prose despite instructions."""
    client = get_client()
    model = model or settings.EXTRACTION_MODEL

    completion = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.1,
        response_format={"type": "json_object"},
    )
    content = completion.choices[0].message.content
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        start, end = content.find("{"), content.rfind("}")
        if start != -1 and end != -1:
            return json.loads(content[start : end + 1])
        raise


def call_text(system_prompt: str, user_prompt: str, model: str | None = None) -> str:
    client = get_client()
    model = model or settings.CHAT_MODEL

    completion = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.3,
    )
    return completion.choices[0].message.content
