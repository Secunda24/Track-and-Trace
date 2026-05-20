from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_, or_
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import random
import re

from app.models.models import Case, Entity, Relationship, CaseEntity, IntelligenceInsight, AuditLog, User
from app.schemas import CaseCreate, CaseUpdate, EntityCreate, RelationshipCreate, InsightBase
from app.core.config import get_settings

settings = get_settings()

# ==================== IDENTITY RESOLUTION ENGINE ====================

def normalize_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone)
    if len(digits) == 10:
        digits = "27" + digits
    return digits

def normalize_address(address: str) -> str:
    return re.sub(r"\s+", " ", address.lower().strip())

def calculate_match_score(entity_a: Entity, entity_b: Entity) -> float:
    score = 0.0

    if entity_a.type != entity_b.type:
        return 0.0

    val_a = entity_a.normalized_value or entity_a.value
    val_b = entity_b.normalized_value or entity_b.value

    if entity_a.type == "phone":
        if val_a == val_b:
            score += 40
    elif entity_a.type == "address":
        if val_a == val_b:
            score += 25
        elif val_a in val_b or val_b in val_a:
            score += 15
    elif entity_a.type == "person":
        # Name similarity
        a_parts = set(val_a.lower().split())
        b_parts = set(val_b.lower().split())
        overlap = len(a_parts & b_parts)
        total = len(a_parts | b_parts)
        if total > 0:
            similarity = overlap / total
            score += similarity * 20
    elif entity_a.type == "employer":
        if val_a.lower() == val_b.lower():
            score += 15
    elif entity_a.type == "email":
        if val_a.lower() == val_b.lower():
            score += 35

    return min(score, 100)

def classify_match(score: float) -> str:
    if score >= 70:
        return "HIGH"
    elif score >= 40:
        return "MEDIUM"
    elif score >= 20:
        return "LOW"
    return "NONE"

# ==================== INTELLIGENCE SCORING ENGINE ====================

def calculate_case_priority_score(case: Case, db: Session) -> float:
    # Data completeness (0-25)
    entity_count = db.query(CaseEntity).filter(CaseEntity.case_id == case.id).count()
    completeness = min(entity_count / 8.0, 1.0) * 25

    # Match confidence (0-25)
    case_entities = db.query(CaseEntity).filter(CaseEntity.case_id == case.id).all()
    entity_ids = [ce.entity_id for ce in case_entities]

    matches = db.query(Relationship).filter(
        or_(
            Relationship.from_entity_id.in_(entity_ids),
            Relationship.to_entity_id.in_(entity_ids)
        )
    ).all()

    if matches:
        avg_confidence = sum(r.confidence_score for r in matches) / len(matches)
        match_conf = min(avg_confidence / 100.0, 1.0) * 25
    else:
        match_conf = 0

    # Relationship density (0-25)
    density = min(len(matches) / 5.0, 1.0) * 25

    # Recency factor (0-25)
    days_old = (datetime.utcnow() - case.created_at).days
    recency = max(0, (30 - days_old) / 30.0) * 25

    total = completeness + match_conf + density + recency
    return round(total, 1)

def get_priority_from_score(score: float) -> str:
    if score >= 75:
        return "critical"
    elif score >= 55:
        return "high"
    elif score >= 30:
        return "medium"
    return "low"

# ==================== RELATIONSHIP GRAPH ENGINE ====================

def build_graph_for_case(case_id: int, db: Session) -> Dict[str, Any]:
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        return {"nodes": [], "edges": []}

    nodes = []
    edges = []
    node_ids = set()

    # Add case node
    case_node_id = f"case_{case.id}"
    nodes.append({
        "id": case_node_id,
        "type": "case",
        "label": case.case_number,
        "data": {
            "name": case.debtor_name,
            "status": case.status,
            "priority": case.priority,
            "score": case.priority_score
        }
    })
    node_ids.add(case_node_id)

    # Add entity nodes
    case_entities = db.query(CaseEntity).filter(CaseEntity.case_id == case_id).all()
    for ce in case_entities:
        entity = ce.entity
        if not entity:
            continue
        node_id = f"entity_{entity.id}"
        if node_id not in node_ids:
            nodes.append({
                "id": node_id,
                "type": entity.type,
                "label": entity.value,
                "data": {
                    "type": entity.type,
                    "normalized": entity.normalized_value,
                    "role": ce.role
                }
            })
            node_ids.add(node_id)

        # Link case to entity
        edges.append({
            "id": f"edge_case_{case.id}_entity_{entity.id}",
            "source": case_node_id,
            "target": node_id,
            "label": "HAS_ENTITY",
            "confidence": 1.0
        })

    # Add relationships between entities
    entity_ids = [ce.entity_id for ce in case_entities]
    relationships = db.query(Relationship).filter(
        or_(
            Relationship.from_entity_id.in_(entity_ids),
            Relationship.to_entity_id.in_(entity_ids)
        )
    ).all()

    for rel in relationships:
        from_id = f"entity_{rel.from_entity_id}"
        to_id = f"entity_{rel.to_entity_id}"

        # Ensure both nodes exist
        if from_id not in node_ids:
            from_entity = db.query(Entity).filter(Entity.id == rel.from_entity_id).first()
            if from_entity:
                nodes.append({
                    "id": from_id,
                    "type": from_entity.type,
                    "label": from_entity.value,
                    "data": {"type": from_entity.type}
                })
                node_ids.add(from_id)

        if to_id not in node_ids:
            to_entity = db.query(Entity).filter(Entity.id == rel.to_entity_id).first()
            if to_entity:
                nodes.append({
                    "id": to_id,
                    "type": to_entity.type,
                    "label": to_entity.value,
                    "data": {"type": to_entity.type}
                })
                node_ids.add(to_id)

        edges.append({
            "id": f"edge_{rel.id}",
            "source": from_id,
            "target": to_id,
            "label": rel.relationship_type,
            "confidence": rel.confidence_score
        })

    return {"nodes": nodes, "edges": edges}

# ==================== AI INSIGHT GENERATOR ====================

def generate_case_insights(case_id: int, db: Session) -> List[Dict[str, Any]]:
    insights = []
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        return insights

    # Get all entities for this case
    case_entities = db.query(CaseEntity).filter(CaseEntity.case_id == case_id).all()
    entity_ids = [ce.entity_id for ce in case_entities]
    entities = {ce.entity_id: ce.entity for ce in case_entities if ce.entity}

    # Find cross-case links
    cross_case_links = db.query(CaseEntity, Case).join(
        Case, CaseEntity.case_id == Case.id
    ).filter(
        CaseEntity.entity_id.in_(entity_ids),
        CaseEntity.case_id != case_id
    ).all()

    if cross_case_links:
        linked_cases = list(set([link.Case.case_number for link in cross_case_links]))
        insights.append({
            "type": "CROSS_CASE_LINK",
            "content": f"Linked to {len(linked_cases)} other case(s): {', '.join(linked_cases[:3])}",
            "confidence": 0.92,
            "icon": "link"
        })

    # Phone reuse analysis
    phones = [e for e in entities.values() if e and e.type == "phone"]
    for phone in phones:
        phone_links = db.query(CaseEntity).filter(
            CaseEntity.entity_id == phone.id,
            CaseEntity.case_id != case_id
        ).count()
        if phone_links > 0:
            insights.append({
                "type": "PHONE_REUSE",
                "content": f"Phone number {phone.value} appears in {phone_links + 1} case(s). Indicates potential identity clustering.",
                "confidence": 0.88,
                "icon": "phone"
            })

    # Address clustering
    addresses = [e for e in entities.values() if e and e.type == "address"]
    for addr in addresses:
        addr_links = db.query(CaseEntity).filter(
            CaseEntity.entity_id == addr.id,
            CaseEntity.case_id != case_id
        ).count()
        if addr_links > 0:
            insights.append({
                "type": "ADDRESS_CLUSTER",
                "content": f"Address '{addr.value}' shared across {addr_links + 1} cases. Possible co-residence or forwarding address.",
                "confidence": 0.85,
                "icon": "map-pin"
            })

    # Employer overlap
    employers = [e for e in entities.values() if e and e.type == "employer"]
    for emp in employers:
        emp_links = db.query(CaseEntity).filter(
            CaseEntity.entity_id == emp.id,
            CaseEntity.case_id != case_id
        ).count()
        if emp_links > 0:
            insights.append({
                "type": "EMPLOYER_OVERLAP",
                "content": f"Employer '{emp.value}' found in {emp_links + 1} case(s). Suggests organized network or shared workplace.",
                "confidence": 0.78,
                "icon": "building"
            })

    # Priority assessment
    if case.priority_score >= 75:
        insights.append({
            "type": "PRIORITY_ALERT",
            "content": "CRITICAL PRIORITY: High cross-linkage density and recent activity detected. Recommend immediate investigation.",
            "confidence": 0.95,
            "icon": "alert-triangle"
        })
    elif case.priority_score >= 55:
        insights.append({
            "type": "PRIORITY_ALERT",
            "content": "HIGH PRIORITY: Moderate linkage detected. Suggested action: Verify primary identifiers within 48 hours.",
            "confidence": 0.82,
            "icon": "alert-circle"
        })

    # Data completeness assessment
    if case.data_completeness < 30:
        insights.append({
            "type": "DATA_GAP",
            "content": "Low data completeness. Additional identifiers (phone, address, employer) would significantly improve match confidence.",
            "confidence": 0.90,
            "icon": "database"
        })

    # Generate narrative insight
    if len(insights) >= 2:
        top_insight = insights[0]
        narrative = f"Based on {len(insights)} intelligence indicators, this case presents a {case.priority.upper()} priority profile. "
        if any(i["type"] == "PHONE_REUSE" for i in insights):
            narrative += "Phone number reuse patterns suggest deliberate identity obfuscation or shared communication infrastructure. "
        if any(i["type"] == "ADDRESS_CLUSTER" for i in insights):
            narrative += "Address clustering indicates possible geographic concentration of related subjects. "
        narrative += f"Overall confidence: {case.priority_score}%."

        insights.append({
            "type": "NARRATIVE_SUMMARY",
            "content": narrative,
            "confidence": case.priority_score / 100.0,
            "icon": "brain"
        })

    return insights

# ==================== AUDIT LOGGING ====================

def log_action(db: Session, action: str, details: str, user_id: Optional[int] = None, case_id: Optional[int] = None, ip_address: str = "0.0.0.0"):
    log = AuditLog(
        user_id=user_id,
        case_id=case_id,
        action=action,
        details=details,
        ip_address=ip_address
    )
    db.add(log)
    db.commit()

# ==================== DASHBOARD STATS ====================

def get_dashboard_stats(db: Session) -> Dict[str, Any]:
    total_cases = db.query(Case).count()
    active_cases = db.query(Case).filter(Case.status == "active").count()
    high_priority = db.query(Case).filter(Case.priority.in_(["high", "critical"])).count()
    critical = db.query(Case).filter(Case.priority == "critical").count()
    total_entities = db.query(Entity).count()
    total_relationships = db.query(Relationship).count()

    # Cases this month
    month_start = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0)
    cases_this_month = db.query(Case).filter(Case.created_at >= month_start).count()

    # Avg resolution rate (mock calculation based on closed cases)
    closed_cases = db.query(Case).filter(Case.status == "closed").count()
    resolution_rate = (closed_cases / total_cases * 100) if total_cases > 0 else 0

    return {
        "total_cases": total_cases,
        "active_cases": active_cases,
        "high_priority_cases": high_priority,
        "critical_cases": critical,
        "total_entities": total_entities,
        "total_relationships": total_relationships,
        "avg_resolution_rate": round(resolution_rate, 1),
        "cases_this_month": cases_this_month
    }

def get_intelligence_feed(db: Session, limit: int = 20) -> List[Dict[str, Any]]:
    feed = []

    # Recent case creations
    recent_cases = db.query(Case).order_by(desc(Case.created_at)).limit(5).all()
    for case in recent_cases:
        feed.append({
            "id": f"feed_case_{case.id}",
            "type": "CASE_CREATED",
            "message": f"New case opened: {case.debtor_name} ({case.case_number})",
            "timestamp": case.created_at.isoformat(),
            "priority": case.priority,
            "case_id": case.id
        })

    # High priority alerts
    high_prio = db.query(Case).filter(Case.priority.in_(["critical", "high"])).order_by(desc(Case.priority_score)).limit(5).all()
    for case in high_prio:
        feed.append({
            "id": f"feed_alert_{case.id}",
            "type": "PRIORITY_ALERT",
            "message": f"{case.priority.upper()} priority alert: {case.debtor_name} - Score: {case.priority_score}",
            "timestamp": case.updated_at.isoformat(),
            "priority": case.priority,
            "case_id": case.id
        })

    # Cross-case links
    relationships = db.query(Relationship).order_by(desc(Relationship.created_at)).limit(5).all()
    for rel in relationships:
        feed.append({
            "id": f"feed_rel_{rel.id}",
            "type": "LINKAGE_DETECTED",
            "message": f"New linkage detected: {rel.relationship_type} (confidence: {rel.confidence_score}%)",
            "timestamp": rel.created_at.isoformat(),
            "priority": "medium",
            "case_id": None
        })

    # Sort by timestamp
    feed.sort(key=lambda x: x["timestamp"], reverse=True)
    return feed[:limit]
