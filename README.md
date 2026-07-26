# AIVOA Complaint Management System

AI-powered customer complaint intake for a pharmaceutical (API & FDF) QMS. Upload or paste
a complaint email/document → a LangGraph agent (Groq `gemma2-9b-it` + `llama-3.3-70b-versatile`)
extracts structured fields, checks completeness, classifies risk, flags duplicates, and
summarizes it → the form and AI Copilot panel populate automatically.

## Stack
- **Frontend:** React + Redux Toolkit (Vite), Google Inter font
- **Backend:** FastAPI
- **AI Agent:** LangGraph `StateGraph` orchestrating 5 nodes over Groq
- **DB:** PostgreSQL (SQLAlchemy ORM)

## Architecture

```
Upload/Paste (React) --> POST /api/ai/extract --> LangGraph pipeline:

  extract_fields  -->  completeness_check  -->  risk_classification
                                                       |
                                                       v
                                              duplicate_check --> summarize --> response

Response populates:
  - Left panel form fields (Redux state)
  - Right panel AI Copilot card (completeness %, missing fields, risk badge, summary)
```

- `backend/app/agent/nodes.py` — one function per pipeline stage, each a single focused
  Groq call (or a plain DB lookup for duplicate detection, since exact batch/product
  matching is cheaper and more reliable than an LLM call there).
- `backend/app/agent/graph.py` — wires those nodes into the LangGraph `StateGraph`.
- `backend/app/routers/ai.py` — `/api/ai/extract` (file upload), `/api/ai/extract-text`
  (JSON body), `/api/ai/chat` (the "Ask me anything" copilot box).
- `backend/app/routers/complaints.py` — CRUD for saved complaints (`Save Complaint` button).
- `frontend/src/store/complaintSlice.js` — Redux slice: form fields, extraction progress,
  AI copilot results, chat log, async thunks calling the API.

## Bonus AI features implemented
1. **Completeness Checker** — score + list of missing required fields.
2. **AI Risk Classification** — Critical / Major / Minor (ICH Q9-style reasoning) + priority.
3. **Duplicate Complaint Detection** — flags existing complaints with the same product + batch/lot.
4. **Complaint Summary** — one-paragraph executive summary for QA triage.
5. **AI Copilot chat** — ask follow-up questions about the currently loaded complaint.

## Setup

### 1. Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL running locally (or a hosted instance)
- A free Groq API key: https://console.groq.com/keys

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# edit .env: set GROQ_API_KEY and DATABASE_URL

# create the database once, e.g.:
#   psql -U postgres -c "CREATE DATABASE aivoa_complaints;"

uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000`. Interactive docs at `http://localhost:8000/docs`.
Tables are auto-created on startup — no separate migration step needed for this assignment.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api/*` to the backend (see
`vite.config.js`), so no CORS setup is needed in dev beyond `CORS_ORIGINS` in `.env`.

### 4. Try it
1. Open `http://localhost:5173`.
2. Drag-drop or paste one of the sample complaints in `backend/sample_data/`
   (`sample_complaint_1.txt` = minor/discoloration, `sample_complaint_2.txt` =
   critical/contamination — good for showing the risk classifier range).
3. Watch the extraction progress bar, then see the form and AI Copilot card populate.
4. Ask the copilot a question like "why was this classified as critical?".
5. Click **Save Complaint** to persist it to Postgres; submit the same batch/product
   text again to see duplicate detection fire.

## Notes for reviewers
- No human-written business logic was hand-typed from scratch without AI assistance per
  the assignment's tooling allowance, but every file was read and adapted rather than
  pasted blind — happy to walk through any part of the pipeline in the interview.
- `psycopg2-binary` is used for simplicity; on Python 3.13 + Windows this can hit build
  issues (missing pg_config) — installing `psycopg2-binary` wheels directly (as pinned
  in requirements.txt) avoids that; if it still fails, `pip install psycopg2-binary
  --only-binary :all:` forces the prebuilt wheel.
- Duplicate detection is a deterministic DB lookup rather than an LLM call — cheaper,
  faster, and more trustworthy for an exact-match case like "same batch + same product."
