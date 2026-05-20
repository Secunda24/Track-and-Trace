from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Case
from app.services import build_graph_for_case
from app.schemas import GraphData

router = APIRouter(prefix="/graph", tags=["graph"])

@router.get("/case/{case_id}")
def get_case_graph(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    graph = build_graph_for_case(case_id, db)
    return graph

@router.get("/global")
def get_global_graph(db: Session = Depends(get_db)):
    from sqlalchemy import func
    from app.models.models import Entity, Relationship

    nodes = []
    edges = []
    node_ids = set()

    # Get top entities by relationship count
    entity_counts = db.query(
        Entity.id,
        Entity.type,
        Entity.value,
        func.count(Relationship.id).label("rel_count")
    ).outerjoin(Relationship, 
        (Relationship.from_entity_id == Entity.id) | (Relationship.to_entity_id == Entity.id)
    ).group_by(Entity.id).order_by(func.count(Relationship.id).desc()).limit(80).all()

    for e in entity_counts:
        node_id = f"entity_{e.id}"
        nodes.append({
            "id": node_id,
            "type": e.type,
            "label": e.value,
            "data": {"rel_count": e.rel_count or 0}
        })
        node_ids.add(node_id)

    # Get relationships between these entities
    entity_ids = [e.id for e in entity_counts]
    relationships = db.query(Relationship).filter(
        Relationship.from_entity_id.in_(entity_ids),
        Relationship.to_entity_id.in_(entity_ids)
    ).limit(150).all()

    for rel in relationships:
        from_id = f"entity_{rel.from_entity_id}"
        to_id = f"entity_{rel.to_entity_id}"
        if from_id in node_ids and to_id in node_ids:
            edges.append({
                "id": f"edge_{rel.id}",
                "source": from_id,
                "target": to_id,
                "label": rel.relationship_type,
                "confidence": rel.confidence_score
            })

    return {"nodes": nodes, "edges": edges}
