from contextlib import asynccontextmanager
import logging
from pathlib import Path
import sys
import types

# Allow `from backend.*` imports to resolve when deployed standalone with root="backend" on Vercel
_BACKEND_DIR = Path(__file__).resolve().parent
try:
    import backend as _backend_pkg  # noqa: F401
except ModuleNotFoundError:
    _pkg = types.ModuleType("backend")
    _pkg.__path__ = [str(_BACKEND_DIR)]
    _pkg.__package__ = "backend"
    _pkg.__file__ = str(_BACKEND_DIR / "__init__.py")
    sys.modules["backend"] = _pkg

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config.database import SessionLocal, check_database_connection
from backend.config.settings import get_settings
from backend.routes import (
    authentication,
    availability,
    books,
    categories,
    scanning,
)
from backend.services.auth_service import ensure_default_admin

logger = logging.getLogger("smartlib.main")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Safe, idempotent initial admin bootstrap on server startup (skip under pytest)
    if "pytest" not in sys.modules and SessionLocal is not None:
        db = SessionLocal()
        try:
            created = ensure_default_admin(db)
            if created:
                logger.info("Initial administrator operator account bootstrapped.")
        except Exception as exc:
            logger.warning("Skipped initial admin bootstrap on startup: %s", exc)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="REST API for SmartLib AI — Book Identification, Academic Classification & Availability Management.",
    lifespan=lifespan,
)

dev_origin_regex = (
    r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$"
    if settings.app_env.lower() != "production"
    else None
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=dev_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_private_network=True,
)

app.include_router(authentication.router)
app.include_router(books.router)
app.include_router(categories.router)
app.include_router(availability.router)
app.include_router(scanning.router)


@app.get("/", tags=["Health"])
def root():
    return {
        "service": settings.app_name,
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
@app.get("/api/health", tags=["Health"])
async def health_check():
    db_ok, db_message = check_database_connection()
    ml_status = await scanning.check_ml_service_health()
    return {
        "status": "ok" if db_ok else "degraded",
        "database_connected": db_ok,
        "database_message": db_message,
        "ml_service": ml_status,
    }
