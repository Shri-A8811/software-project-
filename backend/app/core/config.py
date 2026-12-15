import os
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"
BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    PROJECT_NAME: str = "AgroFlow"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-only-change-me-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Security / Governance
    STAFF_INVITE_CODE: str = os.getenv("STAFF_INVITE_CODE", "")

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./agrofam.db")
    
    # File Storage path for reports, documents, exports (matching UML Deployment diagram File Storage node)
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", "./storage_uploads")

    # Unified deployment: serve built frontend SPA from FastAPI when enabled
    SERVE_FRONTEND: bool = False
    FRONTEND_DIST_DIR: str = ""

    # CORS
    CORS_ORIGINS: str = ""
    CORS_ORIGIN_REGEX: str = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]

    @property
    def cors_origins_list(self) -> List[str]:
        origins = list(self.BACKEND_CORS_ORIGINS)
        for item in self.CORS_ORIGINS.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        return origins

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=(ROOT_ENV, BACKEND_ENV),
        extra="ignore",
    )

settings = Settings()
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
