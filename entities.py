from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.models import Entity, CaseEntity, Case, Relationship
from app.schemas import EntityCreate, EntityResponse
from app.services import normalize_phone, normalize_address, calculate_match_score, classify_match

router = APIRouter(prefix="/entities", tags=["entities"])

@router.get("/", response_model=List[EntityResponse])
def list_entities(
    type: str = None,
    search: str = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(Entity)
    if type:
        query = query.filter(Entity.type == type)
    if search:
        query = query.filter(Entity.value.ilike(f"%{search}%"))

    return query.offset(skip).limit(limit).all()

@router.post("/", response_model=EntityResponse)
def create_entity(entity: EntityCreate, db: Session = Depends(get_db)):
    normalized = entity.value
    if entity.type == "phone":
        normalized = normalize_phone(entity.value)
    elif entity.type == "address":
        normalized = normalize_address(entity.value)

    db_entity = Entity(
        type=entity.type,
        value=entity.value,
        normalized_value=normalized,
        metadata_json=entity.metadata_json or {}
    )
    db.add(db_entity)
    db.commit()
    db.refresh(db_entity)

    # Auto-link to similar entities
    similar = db.query(Entity).filter(
        Entity.type == entity.type,
        Entity.id != db_entity.id
    ).all()

    for sim in similar:
        score = calculate_match_score(db_entity, sim)
        if score >= 20:
            rel = Relationship(
                from_entity_id=db_entity.id,
                to_entity_id=sim.id,
                relationship_type="SIMILAR_TO",
                confidence_score=score,
                evidence=f"Auto-matched via {entity.type} similarity"
            )
            db.add(rel)

    db.commit()
    return db_entity

@router.get("/{entity_id}/cases")
def get_entity_cases(entity_id: int, db: Session = Depends(get_db)):
    entity = db.query(Entity).filter(Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(status_code=404, detail="Entity not found")

    case_links = db.query(CaseEntity, Case).join(Case, CaseEntity.case_id == Case.id).filter(
        CaseEntity.entity_id == entity_id
    ).all()

    return [{"case": c, "role": ce.role} for ce, c in case_links]
