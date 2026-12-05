from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from backend.config.database import get_db
from backend.schemas.availability import (
    AddCopiesRequest,
    BookAvailabilitySummary,
    DashboardStatsResponse,
    UpdateCopyStatusRequest,
)
from backend.schemas.book import BookCopyRead
from backend.services import availability_service
from backend.utils.security import require_admin

router = APIRouter(prefix="/api/availability", tags=["Availability"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(db: Session = Depends(get_db)):
    return availability_service.get_dashboard_statistics(db)


@router.get("", response_model=List[BookAvailabilitySummary])
def list_availability(
    q: Optional[str] = Query(default=None),
    category_id: Optional[UUID] = Query(default=None),
    only_available: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return availability_service.list_books_availability(
        db, q=q, category_id=category_id, only_available=only_available
    )


@router.get("/books/{book_id}", response_model=BookAvailabilitySummary)
def get_book_availability(book_id: UUID, db: Session = Depends(get_db)):
    return availability_service.get_book_availability(db, book_id)


@router.post(
    "/books/{book_id}/copies",
    response_model=BookAvailabilitySummary,
    status_code=status.HTTP_201_CREATED,
)
def add_copies(
    book_id: UUID,
    payload: AddCopiesRequest,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return availability_service.add_physical_copies(db, book_id, payload.count)


@router.patch("/copies/{copy_id}", response_model=BookCopyRead)
def update_copy_availability(
    copy_id: UUID,
    payload: UpdateCopyStatusRequest,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return availability_service.update_copy_status(db, copy_id, payload)
