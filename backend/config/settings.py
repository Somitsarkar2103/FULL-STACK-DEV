from functools import lru_cache
import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


_DEV_FALLBACK_JWT_SECRET = "smartlib-dev-secret-change-in-production"
_DEV_FALLBACK_ADMIN_PASSWORD = "Admin@SmartLib2026"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "SmartLib AI API"
    app_env: str = "development"
    debug: bool = False

    # Supabase PostgreSQL DSN (postgresql+psycopg://...)
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""

    jwt_secret_key: str = _DEV_FALLBACK_JWT_SECRET
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 720

    default_admin_email: str = "admin@university.edu"
    default_admin_password: str = _DEV_FALLBACK_ADMIN_PASSWORD

    # External ML / OCR Service configuration (injected or set in Vercel Dashboard)
    ml_url: str = ""
    ml_api_key: str = ""

    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://localhost:5174,http://localhost:5176,"
        "http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5176"
    )

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = os.environ.get(env_key, "").strip()
            if host:
                origin = host if host.startswith("http") else f"https://{host}"
                if origin not in origins:
                    origins.append(origin)
        return origins

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production" or os.environ.get("VERCEL") == "1"

    def validate_jwt_secret(self) -> str:
        secret = (self.jwt_secret_key or "").strip()
        if self.is_production and (
            not secret
            or secret == _DEV_FALLBACK_JWT_SECRET
            or "CHANGE_ME" in secret
            or len(secret) < 16
        ):
            raise RuntimeError(
                "Unsafe JWT_SECRET_KEY in production. Set a strong secret (>= 16 chars) in environment variables."
            )
        return secret

    def has_safe_bootstrap_admin_password(self) -> bool:
        pwd = (self.default_admin_password or "").strip()
        if not pwd or any(tok in pwd for tok in ("YOUR_", "CHANGE_ME", "REPLACE_WITH")):
            return False
        if self.is_production and (pwd == _DEV_FALLBACK_ADMIN_PASSWORD or len(pwd) < 10):
            return False
        return True

    @property
    def normalized_database_url(self) -> str:
        """Ensure postgres:// or postgresql:// uses the psycopg v3 SQLAlchemy dialect."""
        url = self.database_url.strip()
        if not url:
            return ""
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
