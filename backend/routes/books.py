from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from backend.config.database import get_db
from backend.schemas.book import BookCreate, BookListResponse, BookRead, BookUpdate
from backend.services import book_service
from backend.utils.security import require_admin

router = APIRouter(prefix="/api/books", tags=["Books"])


@router.get("", response_model=BookListResponse)
def list_books(
    q: Optional[str] = Query(default=None),
    category_id: Optional[UUID] = Query(default=None),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = book_service.list_books(
        db,
        q=q,
        category_id=category_id,
        available_only=available_only,
        page=page,
        page_size=page_size,
    )
    return BookListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/search", response_model=BookListResponse)
def search_books(
    q: Optional[str] = Query(default=None),
    title: Optional[str] = Query(default=None),
    author: Optional[str] = Query(default=None),
    isbn: Optional[str] = Query(default=None),
    subject: Optional[str] = Query(default=None),
    category_id: Optional[UUID] = Query(default=None),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    items, total = book_service.list_books(
        db,
        q=q,
        title=title,
        author=author,
        isbn=isbn,
        subject=subject,
        category_id=category_id,
        available_only=available_only,
        page=page,
        page_size=page_size,
    )
    return BookListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/{book_id}", response_model=BookRead)
def get_book(book_id: UUID, db: Session = Depends(get_db)):
    return book_service.get_book_by_id(db, book_id)


@router.post("", response_model=BookRead, status_code=status.HTTP_201_CREATED)
def add_book(
    payload: BookCreate,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return book_service.create_book(db, payload)


@router.put("/{book_id}", response_model=BookRead)
@router.patch("/{book_id}", response_model=BookRead)
def update_book(
    book_id: UUID,
    payload: BookUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return book_service.update_book(db, book_id, payload)


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(
    book_id: UUID,
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    book_service.delete_book(db, book_id)
    return None
