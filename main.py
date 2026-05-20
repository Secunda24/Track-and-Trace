from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.database import engine, Base, SessionLocal
from app.routers import cases, graph, entities, dashboard, reports, auth
from app.seed import seed_database

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        from app.models.models import Case
        count = db.query(Case).count()
        if count == 0:
            seed_database(db)
            print("Database seeded successfully")
        else:
            print(f"Database already has {count} cases")
    finally:
        db.close()
    yield
    print("Shutting down...")

app = FastAPI(
    title="Track & Trace Intelligence Platform",
    description="FBI-style investigation intelligence system",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(cases.router)
app.include_router(graph.router)
app.include_router(entities.router)
app.include_router(dashboard.router)
app.include_router(reports.router)

@app.get("/")
def root():
    return {"name": "Track & Trace Intelligence Platform", "version": "1.0.0", "status": "operational"}

@app.get("/health")
def health():
    return {"status": "healthy"}
