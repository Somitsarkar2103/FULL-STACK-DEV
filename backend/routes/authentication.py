from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from backend.config.database import get_db
from backend.models import Operator
from backend.schemas.auth import (
    AdminLoginRequest,
    AdminRegisterRequest,
    StudentLoginRequest,
    StudentRegisterRequest,
    TokenResponse,
)
from backend.services import auth_service
from backend.utils.security import bearer_scheme, decode_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/admin/register", response_model=TokenResponse, status_code=201)
def register_admin(
    payload: AdminRegisterRequest,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
):
    # Allow first-run registration only when zero operators exist; once an operator
    # exists, creating additional operator accounts strictly requires an admin JWT.
    if db.query(Operator).count() > 0:
        if credentials is None or not credentials.credentials:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Administrator authentication required to register additional operators.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user = decode_access_token(credentials.credentials)
        if user.get("role") != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator privileges required for this action.",
            )
    return auth_service.register_admin(db, payload)


@router.post("/admin/login", response_model=TokenResponse)
def login_admin(payload: AdminLoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_admin(db, payload)


@router.post("/student/register", response_model=TokenResponse, status_code=201)
def register_student(payload: StudentRegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_student(db, payload)


@router.post("/student/login", response_model=TokenResponse)
def login_student(payload: StudentLoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_student(db, payload)


@router.get("/me")
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return current_user
