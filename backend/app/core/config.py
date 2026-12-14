import os
from typing import List, Union
from pydantic_settings import BaseSettings
from pydantic import AnyHttpUrl, field_validator

class Settings(BaseSettings):
    PROJECT_NAME: str = "AgroFlow"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "agroflow-secret-super-secure-key-2026-production-ready")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Security / Governance
    STAFF_INVITE_CODE: str = os.getenv("STAFF_INVITE_CODE", "")

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./agrofam.db")
    
    # File Storage path for reports, documents, exports (matching UML Deployment diagram File Storage node)
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", "./storage_uploads")
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
