from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

class CaseStatus(str, Enum):
    ACTIVE = "active"
    COLD = "cold"
    CLOSED = "closed"
    PENDING = "pending"

class PriorityLevel(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class EntityType(str, Enum):
    PERSON = "person"
    PHONE = "phone"
    ADDRESS = "address"
    EMPLOYER = "employer"
    EMAIL = "email"
    VEHICLE = "vehicle"
    CASE = "case"

# Entity schemas
class EntityBase(BaseModel):
    type: str
    value: str
    normalized_value: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = {}

class EntityCreate(EntityBase):
    pass

class EntityResponse(EntityBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Relationship schemas
class RelationshipBase(BaseModel):
    from_entity_id: int
    to_entity_id: int
    relationship_type: str
    confidence_score: Optional[float] = 0.0
    evidence: Optional[str] = None

class RelationshipCreate(RelationshipBase):
    pass

class RelationshipResponse(RelationshipBase):
    id: int
    created_at: datetime
    from_entity: Optional[EntityResponse] = None
    to_entity: Optional[EntityResponse] = None

    class Config:
        from_attributes = True

# Case Entity Link
class CaseEntityBase(BaseModel):
    case_id: int
    entity_id: int
    role: Optional[str] = "subject"

class CaseEntityResponse(CaseEntityBase):
    id: int
    entity: Optional[EntityResponse] = None

    class Config:
        from_attributes = True

# Case schemas
class CaseBase(BaseModel):
    case_number: str
    debtor_name: str
    status: Optional[str] = "active"
    priority: Optional[str] = "medium"
    notes: Optional[str] = None

class CaseCreate(CaseBase):
    pass

class CaseUpdate(BaseModel):
    debtor_name: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    notes: Optional[str] = None

class CaseMetrics(BaseModel):
    priority_score: float
    data_completeness: float
    match_confidence: float
    relationship_density: float
    recency_factor: float

class CaseResponse(CaseBase):
    id: int
    priority_score: float
    data_completeness: float
    match_confidence: float
    relationship_density: float
    recency_factor: float
    created_at: datetime
    updated_at: datetime
    entities: List[CaseEntityResponse] = []
    metrics: Optional[CaseMetrics] = None

    class Config:
        from_attributes = True

class CaseDetailResponse(CaseResponse):
    insights: List[Dict[str, Any]] = []
    related_cases: List[Dict[str, Any]] = []
    timeline: List[Dict[str, Any]] = []

# Graph Node/Edge for frontend
class GraphNode(BaseModel):
    id: str
    type: str
    label: str
    data: Dict[str, Any]
    x: Optional[float] = None
    y: Optional[float] = None

class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str
    confidence: float

class GraphData(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]

# Insight schema
class InsightBase(BaseModel):
    case_id: int
    insight_type: str
    content: str
    confidence: Optional[float] = 0.0

class InsightResponse(InsightBase):
    id: int
    generated_at: datetime

    class Config:
        from_attributes = True

# Dashboard schemas
class DashboardStats(BaseModel):
    total_cases: int
    active_cases: int
    high_priority_cases: int
    critical_cases: int
    total_entities: int
    total_relationships: int
    avg_resolution_rate: float
    cases_this_month: int

class IntelligenceFeedItem(BaseModel):
    id: str
    type: str
    message: str
    timestamp: str
    priority: str
    case_id: Optional[int] = None

# Report schema
class ReportData(BaseModel):
    case_id: int
    title: str
    generated_at: str
    case_details: Dict[str, Any]
    entities: List[Dict[str, Any]]
    relationships: List[Dict[str, Any]]
    insights: List[Dict[str, Any]]
    timeline: List[Dict[str, Any]]
    investigator: Optional[str] = None
