from typing import List, Optional, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from backend.models import Book, BookCopy, Category
from backend.schemas.book import BookCopyRead, BookCreate, BookRead, BookUpdate


def compute_book_availability_status(available_copies: int) -> str:
    """Apply SmartLib AI availability rule: Available if > 0 else Unavailable."""
    return "Available" if available_copies > 0 else "Unavailable"


def serialize_book(book: Book) -> BookRead:
    copies = sorted(book.copies, key=lambda c: c.created_at)
    total_copies = len(copies)
    available_copies = sum(1 for c in copies if c.status == "Available")
    unavailable_copies = total_copies - available_copies
    return BookRead(
        id=book.id,
        title=book.title,
        author=book.author,
        publisher=book.publisher,
        isbn=book.isbn,
        category_id=book.category_id,
        category_name=book.category.category_name if book.category else None,
        description=book.description,
        cover_image_url=book.cover_image_url,
        created_at=book.created_at,
        total_copies=total_copies,
        available_copies=available_copies,
        unavailable_copies=unavailable_copies,
        status=compute_book_availability_status(available_copies),  # type: ignore[arg-type]
        copies=[BookCopyRead.model_validate(c) for c in copies],
    )


def create_book(db: Session, payload: BookCreate) -> BookRead:
    existing = db.query(Book).filter(Book.isbn == payload.isbn.strip()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A book with ISBN '{payload.isbn}' already exists.",
        )

    if payload.category_id is not None:
        cat = db.query(Category).filter(Category.id == payload.category_id).first()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specified category_id was not found.",
            )

    book = Book(
        title=payload.title.strip(),
        author=payload.author.strip(),
        publisher=payload.publisher.strip(),
        isbn=payload.isbn.strip(),
        category_id=payload.category_id,
        description=payload.description.strip(),
        cover_image_url=payload.cover_image_url.strip(),
    )
    db.add(book)
    db.flush()

    for _ in range(payload.initial_copies):
        db.add(BookCopy(book_id=book.id, status="Available"))

    db.commit()
    db.refresh(book)
    loaded = (
        db.query(Book)
        .options(joinedload(Book.category), joinedload(Book.copies))
        .filter(Book.id == book.id)
        .first()
    )
    return serialize_book(loaded or book)


def get_book_by_id(db: Session, book_id: UUID) -> BookRead:
    book = (
        db.query(Book)
        .options(joinedload(Book.category), joinedload(Book.copies))
        .filter(Book.id == book_id)
        .first()
    )
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    return serialize_book(book)


def list_books(
    db: Session,
    *,
    q: Optional[str] = None,
    title: Optional[str] = None,
    author: Optional[str] = None,
    isbn: Optional[str] = None,
    subject: Optional[str] = None,
    category_id: Optional[UUID] = None,
    available_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> Tuple[List[BookRead], int]:
    query = db.query(Book).options(joinedload(Book.category), joinedload(Book.copies))

    if q and q.strip():
        term = f"%{q.strip().lower()}%"
        query = query.outerjoin(Category, Book.category_id == Category.id).filter(
            or_(
                func.lower(Book.title).like(term),
                func.lower(Book.author).like(term),
                func.lower(Book.isbn).like(term),
                func.lower(Book.description).like(term),
                func.lower(func.coalesce(Category.category_name, "")).like(term),
            )
        )

    if title and title.strip():
        query = query.filter(func.lower(Book.title).like(f"%{title.strip().lower()}%"))

    if author and author.strip():
        query = query.filter(func.lower(Book.author).like(f"%{author.strip().lower()}%"))

    if isbn and isbn.strip():
        query = query.filter(func.lower(Book.isbn).like(f"%{isbn.strip().lower()}%"))

    if subject and subject.strip():
        subj_term = f"%{subject.strip().lower()}%"
        query = query.outerjoin(Category, Book.category_id == Category.id).filter(
            or_(
                func.lower(Book.description).like(subj_term),
                func.lower(Book.title).like(subj_term),
                func.lower(func.coalesce(Category.category_name, "")).like(subj_term),
            )
        )

    if category_id is not None:
        query = query.filter(Book.category_id == category_id)

    books = query.order_by(Book.created_at.desc()).all()

    # Deduplicate joinedload results cleanly and apply available_only filter
    seen_ids = set()
    serialized: List[BookRead] = []
    for b in books:
        if b.id in seen_ids:
            continue
        seen_ids.add(b.id)
        item = serialize_book(b)
        if available_only and item.available_copies <= 0:
            continue
        serialized.append(item)

    total = len(serialized)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return serialized[start:end], total


def update_book(db: Session, book_id: UUID, payload: BookUpdate) -> BookRead:
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")

    if payload.isbn is not None and payload.isbn.strip() != book.isbn:
        conflict = (
            db.query(Book)
            .filter(Book.isbn == payload.isbn.strip(), Book.id != book_id)
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another book with ISBN '{payload.isbn}' already exists.",
            )
        book.isbn = payload.isbn.strip()

    if payload.category_id is not None:
        cat = db.query(Category).filter(Category.id == payload.category_id).first()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specified category_id was not found.",
            )
        book.category_id = payload.category_id

    if payload.title is not None:
        book.title = payload.title.strip()
    if payload.author is not None:
        book.author = payload.author.strip()
    if payload.publisher is not None:
        book.publisher = payload.publisher.strip()
    if payload.description is not None:
        book.description = payload.description.strip()
    if payload.cover_image_url is not None:
        book.cover_image_url = payload.cover_image_url.strip()

    db.commit()
    return get_book_by_id(db, book_id)


def delete_book(db: Session, book_id: UUID) -> None:
    book = db.query(Book).filter(Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found.")
    db.delete(book)
    db.commit()
