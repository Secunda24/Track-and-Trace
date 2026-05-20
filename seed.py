from sqlalchemy.orm import Session
from faker import Faker
import random
from datetime import datetime, timedelta

from app.models.models import Case, Entity, CaseEntity, Relationship, User, AuditLog
from app.core.security import get_password_hash

fake = Faker()
Faker.seed(42)
random.seed(42)

# Shared data pools for cross-linking
SHARED_PHONES = [
    "+27 82 555 1234", "+27 83 444 5678", "+27 71 222 9012",
    "+27 72 333 4567", "+27 60 777 8901", "+27 61 888 2345"
]

SHARED_ADDRESSES = [
    "123 Commissioner St, Johannesburg",
    "45 Church St, Pretoria",
    "78 Long St, Cape Town",
    "22 Beach Rd, Durban",
    "99 Main Rd, Port Elizabeth",
    "15 Mandela Drive, Soweto"
]

SHARED_EMPLOYERS = [
    "Transnet Freight Rail",
    "Sasol Energy",
    "Anglo American Platinum",
    "MTN Group",
    "Standard Bank",
    "Pick n Pay Stores"
]

SA_SURNAMES = ["Mkhize", "Ndlovu", "Zulu", "Molefe", "Dlamini", "Nkosi", "Sithole", "Mahlangu",
               "Khumalo", "Mokoena", "Modise", "Mashaba", "Mthembu", "Gumede", "Buthelezi",
               "Zwane", "Shabalala", "Mabena", "Mokwena", "Sebola", "Mabunda", "Mashilo",
               "Motsepe", "Ramaphosa", "Malema", "Zuma", "Mbeki", "Mandela", "Tutu"]

SA_FIRST_NAMES = ["Thabo", "Lerato", "Sipho", "Nomsa", "Bongani", "Precious", "Justice",
                  "Faith", "Hope", "Grace", "Lucky", "Patience", "Wisdom", "Beauty",
                  "John", "Peter", "Mary", "Elizabeth", "Joseph", "David", "Sarah",
                  "Michael", "Daniel", "James", "Robert", "William", "Thomas"]

def seed_database(db: Session):
    print("Seeding database...")

    # Create admin user
    admin = User(
        username="admin",
        email="admin@tracktrace.local",
        hashed_password=get_password_hash("admin123"),
        role="admin"
    )
    db.add(admin)

    investigator = User(
        username="investigator",
        email="inv@tracktrace.local",
        hashed_password=get_password_hash("inv123"),
        role="investigator"
    )
    db.add(investigator)
    db.commit()

    # Create 80 cases
    cases = []
    for i in range(80):
        first = random.choice(SA_FIRST_NAMES)
        last = random.choice(SA_SURNAMES)
        name = f"{first} {last}"

        case = Case(
            case_number=f"TT-2026-{str(i+1).zfill(4)}",
            debtor_name=name,
            status=random.choice(["active", "active", "active", "cold", "pending", "closed"]),
            priority=random.choice(["low", "medium", "medium", "high", "critical"]),
            notes=fake.paragraph(nb_sentences=2),
            created_at=datetime.utcnow() - timedelta(days=random.randint(1, 90))
        )
        db.add(case)
        cases.append(case)

    db.commit()

    # Create entities for each case
    all_entities = []
    entity_value_map = {}  # Track entities by normalized value for linking

    for case in cases:
        case_entities = []

        # Phone - sometimes shared
        if random.random() < 0.25:
            phone_val = random.choice(SHARED_PHONES)
        else:
            phone_val = f"+27 {random.randint(60, 89)} {random.randint(100, 999)} {random.randint(1000, 9999)}"

        phone = Entity(
            type="phone",
            value=phone_val,
            normalized_value=phone_val.replace(" ", "").replace("+", ""),
            metadata_json={"country": "ZA"}
        )
        db.add(phone)
        db.commit()
        db.refresh(phone)
        case_entities.append((phone, "subject"))
        all_entities.append(phone)

        if phone.normalized_value not in entity_value_map:
            entity_value_map[phone.normalized_value] = []
        entity_value_map[phone.normalized_value].append(phone)

        # Address - sometimes shared
        if random.random() < 0.20:
            addr_val = random.choice(SHARED_ADDRESSES)
        else:
            addr_val = fake.street_address() + ", " + fake.city()

        addr = Entity(
            type="address",
            value=addr_val,
            normalized_value=addr_val.lower().strip(),
            metadata_json={"country": "ZA"}
        )
        db.add(addr)
        db.commit()
        db.refresh(addr)
        case_entities.append((addr, "subject"))
        all_entities.append(addr)

        if addr.normalized_value not in entity_value_map:
            entity_value_map[addr.normalized_value] = []
        entity_value_map[addr.normalized_value].append(addr)

        # Employer - sometimes shared
        if random.random() < 0.15:
            emp_val = random.choice(SHARED_EMPLOYERS)
        else:
            emp_val = fake.company()

        emp = Entity(
            type="employer",
            value=emp_val,
            normalized_value=emp_val.lower().strip(),
            metadata_json={"sector": fake.bs().split()[0]}
        )
        db.add(emp)
        db.commit()
        db.refresh(emp)
        case_entities.append((emp, "subject"))
        all_entities.append(emp)

        if emp.normalized_value not in entity_value_map:
            entity_value_map[emp.normalized_value] = []
        entity_value_map[emp.normalized_value].append(emp)

        # Email
        email_val = f"{case.debtor_name.lower().replace(' ', '.')}@{fake.free_email_domain()}"
        email = Entity(
            type="email",
            value=email_val,
            normalized_value=email_val.lower(),
            metadata_json={}
        )
        db.add(email)
        db.commit()
        db.refresh(email)
        case_entities.append((email, "subject"))
        all_entities.append(email)

        # Link case to entities
        for entity, role in case_entities:
            ce = CaseEntity(case_id=case.id, entity_id=entity.id, role=role)
            db.add(ce)

        db.commit()

    # Create relationships between shared entities
    rel_count = 0
    for norm_val, entities in entity_value_map.items():
        if len(entities) > 1:
            for i in range(len(entities)):
                for j in range(i+1, len(entities)):
                    rel = Relationship(
                        from_entity_id=entities[i].id,
                        to_entity_id=entities[j].id,
                        relationship_type="SHARED_WITH",
                        confidence_score=random.uniform(75.0, 99.0),
                        evidence=f"Shared {entities[0].type} value detected across cases"
                    )
                    db.add(rel)
                    rel_count += 1

    db.commit()

    # Create some cross-type relationships
    for case in cases[:30]:
        case_entities_list = db.query(CaseEntity).filter(CaseEntity.case_id == case.id).all()
        if len(case_entities_list) >= 2:
            ce1, ce2 = random.sample(case_entities_list, 2)
            rel = Relationship(
                from_entity_id=ce1.entity_id,
                to_entity_id=ce2.entity_id,
                relationship_type="LINKED_VIA",
                confidence_score=random.uniform(60.0, 95.0),
                evidence="Co-occurrence in same case"
            )
            db.add(rel)

    db.commit()

    # Create audit logs
    for case in cases[:20]:
        log = AuditLog(
            user_id=1,
            case_id=case.id,
            action="CASE_REVIEWED",
            details=f"Case reviewed by investigator",
            ip_address=fake.ipv4()
        )
        db.add(log)

    db.commit()

    # Recalculate priority scores
    from app.services import calculate_case_priority_score, get_priority_from_score
    for case in cases:
        score = calculate_case_priority_score(case, db)
        case.priority_score = score
        case.priority = get_priority_from_score(score)

    db.commit()

    print(f"Seeded: {len(cases)} cases, {len(all_entities)} entities, {rel_count} relationships")
