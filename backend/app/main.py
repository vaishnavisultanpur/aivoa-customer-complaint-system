from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.config import get_settings
from app.routers import complaints, ai

settings = get_settings()

app = FastAPI(
    title="AIVOA Complaint Management API",
    description="AI-powered customer complaint intake for API & FDF quality assurance.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    # Assignment-scope simplicity: create tables directly instead of Alembic migrations.
    Base.metadata.create_all(bind=engine)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


app.include_router(complaints.router)
app.include_router(ai.router)
