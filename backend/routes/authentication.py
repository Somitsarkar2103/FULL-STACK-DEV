from typing import Any, Dict
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.config.database import get_db
from backend.schemas.auth import (
    AdminLoginRequest,
    AdminRegisterRequest,
    StudentLoginRequest,
    StudentRegisterRequest,
    TokenResponse,
)
from backend.services import auth_service
from backend.utils.security import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/admin/register", response_model=TokenResponse, status_code=201)
def register_admin(payload: AdminRegisterRequest, db: Session = Depends(get_db)):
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
