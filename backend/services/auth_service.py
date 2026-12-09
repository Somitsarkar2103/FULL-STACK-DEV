from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.config.settings import get_settings
from backend.models import Operator, Student
from backend.schemas.auth import (
    AdminLoginRequest,
    AdminRegisterRequest,
    StudentLoginRequest,
    StudentRegisterRequest,
    TokenResponse,
    UserProfile,
)
from backend.utils.security import create_access_token, hash_password, verify_password


def register_admin(db: Session, payload: AdminRegisterRequest) -> TokenResponse:
    name = payload.name.strip()
    if len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Full name must be at least 2 characters.",
        )
    email = payload.email.lower().strip()
    existing = db.query(Operator).filter(func.lower(Operator.email) == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An operator account with this email already exists.",
        )

    operator = Operator(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(operator)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An operator account with this email already exists.",
        ) from exc
    db.refresh(operator)

    token = create_access_token(
        subject=operator.id, role="admin", email=operator.email, name=operator.name
    )
    return TokenResponse(
        access_token=token,
        user=UserProfile(
            id=operator.id,
            name=operator.name,
            email=operator.email,
            role="admin",
            created_at=operator.created_at,
        ),
    )


def _is_placeholder_secret(value: str) -> bool:
    v = (value or "").strip()
    return (not v) or any(tok in v for tok in ("YOUR_", "CHANGE_ME", "REPLACE_WITH"))


def ensure_default_admin(db: Session) -> bool:
    """
    Idempotently create the initial administrator account from environment settings
    only when the operators table is empty and a real password is configured.
    Never overwrites or resets existing operator credentials.
    """
    if db.query(Operator).count() > 0:
        return False

    settings = get_settings()
    email = (settings.default_admin_email or "").lower().strip()
    if not email or not settings.has_safe_bootstrap_admin_password():
        return False
    password = settings.default_admin_password

    existing = db.query(Operator).filter(func.lower(Operator.email) == email).first()
    if existing is not None:
        return False

    db.add(
        Operator(
            name="Library Administrator",
            email=email,
            password_hash=hash_password(password),
        )
    )
    db.commit()
    return True


def login_admin(db: Session, payload: AdminLoginRequest) -> TokenResponse:
    email = payload.email.lower().strip()
    operator = db.query(Operator).filter(func.lower(Operator.email) == email).first()

    # Optional first-run bootstrap if configured default admin signs in when no operators exist
    if operator is None:
        settings = get_settings()
        total_ops = db.query(Operator).count()
        if (
            total_ops == 0
            and settings.has_safe_bootstrap_admin_password()
            and email == settings.default_admin_email.lower().strip()
            and payload.password == settings.default_admin_password
        ):
            operator = Operator(
                name="Library Administrator",
                email=email,
                password_hash=hash_password(payload.password),
            )
            db.add(operator)
            db.commit()
            db.refresh(operator)
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid administrator email or password.",
            )

    if not verify_password(payload.password, operator.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator email or password.",
        )

    token = create_access_token(
        subject=operator.id, role="admin", email=operator.email, name=operator.name
    )
    return TokenResponse(
        access_token=token,
        user=UserProfile(
            id=operator.id,
            name=operator.name,
            email=operator.email,
            role="admin",
            created_at=operator.created_at,
        ),
    )


def register_student(db: Session, payload: StudentRegisterRequest) -> TokenResponse:
    name = payload.name.strip()
    email = payload.email.lower().strip()
    student_id = payload.student_id.strip()

    if len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Full name must be at least 2 characters.",
        )
    if len(student_id) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Student ID must be at least 2 characters.",
        )

    if db.query(Student).filter(func.lower(Student.email) == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student account with this email already exists.",
        )
    if db.query(Student).filter(func.lower(Student.student_id) == student_id.lower()).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This student ID is already registered.",
        )

    student = Student(
        name=name,
        email=email,
        student_id=student_id,
        password_hash=hash_password(payload.password),
    )
    db.add(student)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student account with this email or student ID already exists.",
        ) from exc
    db.refresh(student)

    token = create_access_token(
        subject=student.id, role="student", email=student.email, name=student.name
    )
    return TokenResponse(
        access_token=token,
        user=UserProfile(
            id=student.id,
            name=student.name,
            email=student.email,
            role="student",
            student_id=student.student_id,
            created_at=student.created_at,
        ),
    )


def login_student(db: Session, payload: StudentLoginRequest) -> TokenResponse:
    email = payload.email.lower().strip()
    student = db.query(Student).filter(func.lower(Student.email) == email).first()
    if not student or not verify_password(payload.password, student.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid student email or password.",
        )

    token = create_access_token(
        subject=student.id, role="student", email=student.email, name=student.name
    )
    return TokenResponse(
        access_token=token,
        user=UserProfile(
            id=student.id,
            name=student.name,
            email=student.email,
            role="student",
            student_id=student.student_id,
            created_at=student.created_at,
        ),
    )
