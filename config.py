from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./tracktrace.db"
    SECRET_KEY: str = "track-trace-super-secret-key-2026-fbi-demo"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    class Config:
        env_file = ".env"

@lru_cache()
def get_settings():
    return Settings()
