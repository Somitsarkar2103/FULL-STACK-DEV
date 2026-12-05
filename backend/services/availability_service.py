from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload

from backend.models import Book, BookCopy, Category, Student, Transaction
from backend.schemas.availability import (
    BookAvailabilitySummary,
    DashboardStatsResponse,
    UpdateCopyStatusRequest,
)
from backend.schemas.book import BookCopyRead
from backend.schemas.category import CategoryDistributionItem
from backend.services.book_service import compute_book_availability_status


def add_physical_copies(db: Session, book_id: UUID, count: int) -> BookAvailabilitySummary:
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    for _ in range(count):
        db.add(BookCopy(book_id=book.id, status="Available"))

    db.commit()
    return get_book_availability(db, book_id)


def update_copy_status(
    db: Session, copy_id: UUID, payload: UpdateCopyStatusRequest
) -> BookCopyRead:
    copy = db.query(BookCopy).filter(BookCopy.id == copy_id).first()
    if not copy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book copy not found.")

    previous_status = copy.status
    copy.status = payload.status

    # Record transaction audit entry if student_id is supplied or an active issue is returned
    if payload.status == "Issued" and previous_status != "Issued" and payload.student_id is not None:
        student = db.query(Student).filter(Student.id == payload.student_id).first()
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
        db.add(
            Transaction(
                student_id=student.id,
                book_copy_id=copy.id,
                status="Issued",
            )
        )
    elif payload.status == "Available" and previous_status == "Issued":
        open_tx = (
            db.query(Transaction)
            .filter(Transaction.book_copy_id == copy.id, Transaction.status == "Issued")
            .order_by(Transaction.issue_date.desc())
            .first()
        )
        if open_tx:
            open_tx.status = "Returned"
            open_tx.return_date = datetime.now(timezone.utc)

    db.commit()
    db.refresh(copy)
    return BookCopyRead.model_validate(copy)


def get_book_availability(db: Session, book_id: UUID) -> BookAvailabilitySummary:
    book = (
        db.query(Book)
        .options(joinedload(Book.category), joinedload(Book.copies))
        .filter(Book.id == book_id)
        .first()
    )
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    copies = sorted(book.copies, key=lambda c: c.created_at)
    total_copies = len(copies)
    available_copies = sum(1 for c in copies if c.status == "Available")
    unavailable_copies = total_copies - available_copies

    return BookAvailabilitySummary(
        book_id=book.id,
        title=book.title,
        author=book.author,
        isbn=book.isbn,
        category_id=book.category_id,
        category_name=book.category.category_name if book.category else None,
        cover_image_url=book.cover_image_url,
        total_copies=total_copies,
        available_copies=available_copies,
        unavailable_copies=unavailable_copies,
        status=compute_book_availability_status(available_copies),  # type: ignore[arg-type]
        copies=[BookCopyRead.model_validate(c) for c in copies],
    )


def list_books_availability(
    db: Session,
    *,
    q: Optional[str] = None,
    category_id: Optional[UUID] = None,
    only_available: bool = False,
) -> List[BookAvailabilitySummary]:
    query = db.query(Book).options(joinedload(Book.category), joinedload(Book.copies))

    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.filter(
            func.lower(Book.title).like(term)
            | func.lower(Book.author).like(term)
            | func.lower(Book.isbn).like(term)
        )

    if category_id is not None:
        query = query.filter(Book.category_id == category_id)

    books = query.order_by(Book.created_at.desc()).all()
    summaries: List[BookAvailabilitySummary] = []
    seen = set()

    for book in books:
        if book.id in seen:
            continue
        seen.add(book.id)
        copies = sorted(book.copies, key=lambda c: c.created_at)
        total = len(copies)
        available = sum(1 for c in copies if c.status == "Available")
        if only_available and available <= 0:
            continue
        summaries.append(
            BookAvailabilitySummary(
                book_id=book.id,
                title=book.title,
                author=book.author,
                isbn=book.isbn,
                category_id=book.category_id,
                category_name=book.category.category_name if book.category else None,
                cover_image_url=book.cover_image_url,
                total_copies=total,
                available_copies=available,
                unavailable_copies=total - available,
                status=compute_book_availability_status(available),  # type: ignore[arg-type]
                copies=[BookCopyRead.model_validate(c) for c in copies],
            )
        )
    return summaries


def get_dashboard_statistics(db: Session) -> DashboardStatsResponse:
    """Calculate live database statistics without hardcoded values."""
    total_books = db.query(func.count(Book.id)).scalar() or 0
    total_copies = db.query(func.count(BookCopy.id)).scalar() or 0
    available_copies = (
        db.query(func.count(BookCopy.id))
        .filter(BookCopy.status == "Available")
        .scalar()
        or 0
    )
    unavailable_copies = total_copies - available_copies

    cat_rows = (
        db.query(
            Category.id,
            Category.category_name,
            func.count(func.distinct(Book.id)).label("book_count"),
            func.count(BookCopy.id).label("total_copies"),
            func.coalesce(
                func.sum(case((BookCopy.status == "Available", 1), else_=0)), 0
            ).label("available_copies"),
        )
        .outerjoin(Book, Book.category_id == Category.id)
        .outerjoin(BookCopy, BookCopy.book_id == Book.id)
        .group_by(Category.id, Category.category_name)
        .order_by(func.count(BookCopy.id).desc(), Category.category_name.asc())
        .all()
    )

    distribution = [
        CategoryDistributionItem(
            category_id=row.id,
            category_name=row.category_name,
            book_count=int(row.book_count or 0),
            total_copies=int(row.total_copies or 0),
            available_copies=int(row.available_copies or 0),
        )
        for row in cat_rows
    ]

    return DashboardStatsResponse(
        total_books=int(total_books),
        total_copies=int(total_copies),
        available_copies=int(available_copies),
        unavailable_copies=int(unavailable_copies),
        category_distribution=distribution,
    )
