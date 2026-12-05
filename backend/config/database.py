from typing import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.config.settings import get_settings


class Base(DeclarativeBase):
    """Declarative base for all SmartLib AI SQLAlchemy models."""


def _build_engine():
    settings = get_settings()
    dsn = settings.normalized_database_url
    if not dsn:
        return None
    connect_args = {}
    if dsn.startswith("postgresql"):
        connect_args = {"connect_timeout": 10}
    return create_engine(
        dsn,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        connect_args=connect_args,
    )


engine = _build_engine()
SessionLocal = (
    sessionmaker(autocommit=False, autoflush=False, bind=engine)
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per FastAPI request."""
    if SessionLocal is None:
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in backend/.env to connect to Supabase PostgreSQL."
        )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> tuple[bool, str]:
    """Verify live connectivity to the configured Supabase PostgreSQL database."""
    if engine is None:
        return False, "DATABASE_URL is not configured."
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True, "Connected to PostgreSQL."
    except Exception as exc:
        return False, f"Database connection error: {exc}"
