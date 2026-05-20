from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey, Enum, Boolean, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base
from datetime import datetime
import enum

class CaseStatus(str, enum.Enum):
    ACTIVE = "active"
    COLD = "cold"
    CLOSED = "closed"
    PENDING = "pending"

class PriorityLevel(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class EntityType(str, enum.Enum):
    PERSON = "person"
    PHONE = "phone"
    ADDRESS = "address"
    EMPLOYER = "employer"
    EMAIL = "email"
    VEHICLE = "vehicle"
    CASE = "case"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    role = Column(String, default="investigator")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Case(Base):
    __tablename__ = "cases"
    id = Column(Integer, primary_key=True, index=True)
    case_number = Column(String, unique=True, index=True)
    debtor_name = Column(String, index=True)
    status = Column(String, default=CaseStatus.ACTIVE)
    priority = Column(String, default=PriorityLevel.MEDIUM)
    priority_score = Column(Float, default=0.0)
    data_completeness = Column(Float, default=0.0)
    match_confidence = Column(Float, default=0.0)
    relationship_density = Column(Float, default=0.0)
    recency_factor = Column(Float, default=0.0)
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)

    entities = relationship("CaseEntity", back_populates="case")
    audit_logs = relationship("AuditLog", back_populates="case")

class Entity(Base):
    __tablename__ = "entities"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, index=True)
    value = Column(String, index=True)
    normalized_value = Column(String, index=True)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)

    case_links = relationship("CaseEntity", back_populates="entity")
    from_relationships = relationship("Relationship", foreign_keys="Relationship.from_entity_id", back_populates="from_entity")
    to_relationships = relationship("Relationship", foreign_keys="Relationship.to_entity_id", back_populates="to_entity")

class CaseEntity(Base):
    __tablename__ = "case_entities"
    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.id"))
    entity_id = Column(Integer, ForeignKey("entities.id"))
    role = Column(String, default="subject")  # subject, witness, asset, etc.

    case = relationship("Case", back_populates="entities")
    entity = relationship("Entity", back_populates="case_links")

class Relationship(Base):
    __tablename__ = "relationships"
    id = Column(Integer, primary_key=True, index=True)
    from_entity_id = Column(Integer, ForeignKey("entities.id"))
    to_entity_id = Column(Integer, ForeignKey("entities.id"))
    relationship_type = Column(String, index=True)
    confidence_score = Column(Float, default=0.0)
    evidence = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    from_entity = relationship("Entity", foreign_keys=[from_entity_id], back_populates="from_relationships")
    to_entity = relationship("Entity", foreign_keys=[to_entity_id], back_populates="to_relationships")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    case_id = Column(Integer, ForeignKey("cases.id"), nullable=True)
    action = Column(String)
    details = Column(Text)
    ip_address = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)

    case = relationship("Case", back_populates="audit_logs")

class IntelligenceInsight(Base):
    __tablename__ = "insights"
    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.id"))
    insight_type = Column(String)
    content = Column(Text)
    confidence = Column(Float, default=0.0)
    generated_at = Column(DateTime, default=datetime.utcnow)
