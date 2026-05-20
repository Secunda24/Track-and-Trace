from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services import get_dashboard_stats, get_intelligence_feed

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    return get_dashboard_stats(db)

@router.get("/feed")
def intelligence_feed(limit: int = 20, db: Session = Depends(get_db)):
    return get_intelligence_feed(db, limit)
