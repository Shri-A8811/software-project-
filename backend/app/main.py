from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from app.core.config import settings
from app.core.database import Base, engine, ensure_schema_columns
from app.api.api_router import api_router
import app.models  # Ensure all models are registered with Base metadata

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables and non-destructive schema columns on startup
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns(engine)
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Optimizing Agro-Processing Supply Chains to Minimize Post-Harvest Losses and Machinery Downtime.",
    version="1.0.0",
    lifespan=lifespan,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API router
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "database": "connected"
    }


def mount_frontend_spa(target_app: FastAPI, dist_dir: Path) -> bool:
    """Serve static frontend assets and fall back to index.html for SPA routes."""
    resolved = dist_dir.resolve()
    index_file = resolved / "index.html"
    if not index_file.is_file():
        return False

    @target_app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = (resolved / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(resolved):
            return FileResponse(candidate)
        return FileResponse(index_file)

    return True


if settings.SERVE_FRONTEND:
    if settings.FRONTEND_DIST_DIR:
        mount_frontend_spa(app, Path(settings.FRONTEND_DIST_DIR))
    else:
        for candidate_dir in (
            Path(__file__).resolve().parents[2] / "frontend_dist",
            Path(__file__).resolve().parents[3] / "frontend" / "dist",
        ):
            if mount_frontend_spa(app, candidate_dir):
                break


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
