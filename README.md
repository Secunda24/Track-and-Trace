# Backend — Track & Trace Intelligence Platform

## Setup

```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python run.py
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Database

SQLite is used for the demo (zero setup). The database auto-seeds with 80 cases on first run.

## Architecture

- `core/` — Configuration, database connection, security utilities
- `models/` — SQLAlchemy ORM models
- `routers/` — FastAPI route handlers
- `services.py` — Business logic: scoring, matching, graph building, insights
- `seed.py` — Demo data generation with cross-case linkages
