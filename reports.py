from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime

from app.core.database import get_db
from app.models.models import Case, Entity, CaseEntity, Relationship
from app.services import generate_case_insights, build_graph_for_case

router = APIRouter(prefix="/reports", tags=["reports"])

@router.get("/case/{case_id}")
def generate_report(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    insights = generate_case_insights(case_id, db)
    graph = build_graph_for_case(case_id, db)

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

    entity_ids = [ce.entity_id for ce in case.entities]
    relationships = db.query(Relationship).filter(
        (Relationship.from_entity_id.in_(entity_ids)) |
        (Relationship.to_entity_id.in_(entity_ids))
    ).all()

    rel_data = []
    for r in relationships:
        from_e = db.query(Entity).filter(Entity.id == r.from_entity_id).first()
        to_e = db.query(Entity).filter(Entity.id == r.to_entity_id).first()
        rel_data.append({
            "from": from_e.value if from_e else "Unknown",
            "to": to_e.value if to_e else "Unknown",
            "type": r.relationship_type,
            "confidence": r.confidence_score,
            "evidence": r.evidence
        })

    timeline = []
    timeline.append({"date": case.created_at.isoformat(), "event": "Case opened", "type": "creation"})
    for ce in case.entities:
        if ce.entity:
            timeline.append({
                "date": ce.entity.created_at.isoformat(),
                "event": f"{ce.entity.type.upper()} added: {ce.entity.value}",
                "type": "entity_added"
            })
    timeline.sort(key=lambda x: x["date"])

    return {
        "case_id": case.id,
        "title": f"Investigation Report: {case.debtor_name}",
        "generated_at": datetime.utcnow().isoformat(),
        "case_details": {
            "case_number": case.case_number,
            "debtor_name": case.debtor_name,
            "status": case.status,
            "priority": case.priority,
            "priority_score": case.priority_score,
            "notes": case.notes,
            "created_at": case.created_at.isoformat(),
            "updated_at": case.updated_at.isoformat()
        },
        "entities": entities,
        "relationships": rel_data,
        "insights": insights,
        "timeline": timeline,
        "graph": graph,
        "investigator": "System Generated"
    }
