from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.core.database import get_db
from app.models.models import Case, Entity, CaseEntity, Relationship, IntelligenceInsight, AuditLog
from app.schemas import CaseCreate, CaseUpdate, CaseResponse, CaseDetailResponse, CaseMetrics
from app.services import (
    calculate_case_priority_score, get_priority_from_score, build_graph_for_case,
    generate_case_insights, log_action, normalize_phone, normalize_address
)

router = APIRouter(prefix="/cases", tags=["cases"])

@router.get("/", response_model=List[CaseResponse])
def list_cases(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(Case)

    if status:
        query = query.filter(Case.status == status)
    if priority:
        query = query.filter(Case.priority == priority)
    if search:
        query = query.filter(
            Case.debtor_name.ilike(f"%{search}%") |
            Case.case_number.ilike(f"%{search}%")
        )

    cases = query.order_by(Case.priority_score.desc()).offset(skip).limit(limit).all()

    # Attach metrics
    result = []
    for case in cases:
        case_dict = {
            "id": case.id,
            "case_number": case.case_number,
            "debtor_name": case.debtor_name,
            "status": case.status,
            "priority": case.priority,
            "notes": case.notes,
            "priority_score": case.priority_score,
            "data_completeness": case.data_completeness,
            "match_confidence": case.match_confidence,
            "relationship_density": case.relationship_density,
            "recency_factor": case.recency_factor,
            "created_at": case.created_at,
            "updated_at": case.updated_at,
            "entities": [],
            "metrics": CaseMetrics(
                priority_score=case.priority_score,
                data_completeness=case.data_completeness,
                match_confidence=case.match_confidence,
                relationship_density=case.relationship_density,
                recency_factor=case.recency_factor
            )
        }
        result.append(case_dict)

    return result

@router.get("/{case_id}", response_model=CaseDetailResponse)
def get_case(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    # Recalculate score
    score = calculate_case_priority_score(case, db)
    case.priority_score = score
    case.priority = get_priority_from_score(score)
    db.commit()

    # Build entities list
    entities = []
    for ce in case.entities:
        if ce.entity:
            entities.append({
                "id": ce.entity.id,
                "type": ce.entity.type,
                "value": ce.entity.value,
                "role": ce.role,
                "normalized": ce.entity.normalized_value
            })

    # Get insights
    insights = generate_case_insights(case_id, db)

    # Get related cases
    entity_ids = [ce.entity_id for ce in case.entities]
    related = db.query(CaseEntity, Case).join(Case, CaseEntity.case_id == Case.id).filter(
        CaseEntity.entity_id.in_(entity_ids),
        CaseEntity.case_id != case_id
    ).all()

    related_cases = []
    seen = set()
    for ce, c in related:
        if c.id not in seen:
            seen.add(c.id)
            related_cases.append({
                "id": c.id,
                "case_number": c.case_number,
                "debtor_name": c.debtor_name,
                "priority": c.priority,
                "shared_entities": 1
            })

    # Timeline
    timeline = []
    timeline.append({
        "date": case.created_at.isoformat(),
        "event": "Case opened",
        "type": "creation"
    })

    for ce in case.entities:
        if ce.entity:
            timeline.append({
                "date": ce.entity.created_at.isoformat(),
                "event": f"{ce.entity.type.upper()} added: {ce.entity.value}",
                "type": "entity_added"
            })

    timeline.sort(key=lambda x: x["date"])

    return {
        "id": case.id,
        "case_number": case.case_number,
        "debtor_name": case.debtor_name,
        "status": case.status,
        "priority": case.priority,
        "notes": case.notes,
        "priority_score": case.priority_score,
        "data_completeness": case.data_completeness,
        "match_confidence": case.match_confidence,
        "relationship_density": case.relationship_density,
        "recency_factor": case.recency_factor,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "entities": [],
        "metrics": CaseMetrics(
            priority_score=case.priority_score,
            data_completeness=case.data_completeness,
            match_confidence=case.match_confidence,
            relationship_density=case.relationship_density,
            recency_factor=case.recency_factor
        ),
        "insights": insights,
        "related_cases": related_cases,
        "timeline": timeline
    }

@router.post("/", response_model=CaseResponse)
def create_case(case_data: CaseCreate, db: Session = Depends(get_db)):
    case = Case(
        case_number=case_data.case_number,
        debtor_name=case_data.debtor_name,
        status=case_data.status or "active",
        priority=case_data.priority or "medium",
        notes=case_data.notes
    )
    db.add(case)
    db.commit()
    db.refresh(case)

    log_action(db, "CASE_CREATED", f"Created case {case.case_number} for {case.debtor_name}")

    return {
        "id": case.id,
        "case_number": case.case_number,
        "debtor_name": case.debtor_name,
        "status": case.status,
        "priority": case.priority,
        "notes": case.notes,
        "priority_score": case.priority_score,
        "data_completeness": case.data_completeness,
        "match_confidence": case.match_confidence,
        "relationship_density": case.relationship_density,
        "recency_factor": case.recency_factor,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "entities": [],
        "metrics": CaseMetrics(
            priority_score=case.priority_score,
            data_completeness=case.data_completeness,
            match_confidence=case.match_confidence,
            relationship_density=case.relationship_density,
            recency_factor=case.recency_factor
        )
    }

@router.put("/{case_id}", response_model=CaseResponse)
def update_case(case_id: int, case_update: CaseUpdate, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    update_data = case_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(case, field, value)

    case.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(case)

    log_action(db, "CASE_UPDATED", f"Updated case {case.case_number}", case_id=case_id)

    return {
        "id": case.id,
        "case_number": case.case_number,
        "debtor_name": case.debtor_name,
        "status": case.status,
        "priority": case.priority,
        "notes": case.notes,
        "priority_score": case.priority_score,
        "data_completeness": case.data_completeness,
        "match_confidence": case.match_confidence,
        "relationship_density": case.relationship_density,
        "recency_factor": case.recency_factor,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "entities": [],
        "metrics": CaseMetrics(
            priority_score=case.priority_score,
            data_completeness=case.data_completeness,
            match_confidence=case.match_confidence,
            relationship_density=case.relationship_density,
            recency_factor=case.recency_factor
        )
    }

@router.delete("/{case_id}")
def delete_case(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    db.delete(case)
    db.commit()

    log_action(db, "CASE_DELETED", f"Deleted case {case.case_number}", case_id=case_id)

    return {"message": "Case deleted successfully"}
