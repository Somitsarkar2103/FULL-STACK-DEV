from typing import List
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from backend.models import Book, Category
from backend.schemas.category import CategoryCreate, CategoryRead, CategoryUpdate


def list_categories(db: Session) -> List[CategoryRead]:
    categories = (
        db.query(Category)
        .options(joinedload(Category.books).joinedload(Book.copies))
        .order_by(Category.category_name.asc())
        .all()
    )
    results: List[CategoryRead] = []
    for cat in categories:
        total_copies = sum(len(b.copies) for b in cat.books)
        available_copies = sum(
            sum(1 for c in b.copies if c.status == "Available") for b in cat.books
        )
        results.append(
            CategoryRead(
                id=cat.id,
                category_name=cat.category_name,
                description=cat.description,
                book_count=len(cat.books),
                total_copies=total_copies,
                available_copies=available_copies,
            )
        )
    return results


def create_category(db: Session, payload: CategoryCreate) -> CategoryRead:
    name = payload.category_name.strip()
    existing = (
        db.query(Category)
        .filter(func.lower(Category.category_name) == name.lower())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Category '{name}' already exists.",
        )

    cat = Category(category_name=name, description=payload.description.strip())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return CategoryRead(
        id=cat.id,
        category_name=cat.category_name,
        description=cat.description,
        book_count=0,
        total_copies=0,
        available_copies=0,
    )


def update_category(db: Session, category_id: UUID, payload: CategoryUpdate) -> CategoryRead:
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    if payload.category_name is not None:
        new_name = payload.category_name.strip()
        conflict = (
            db.query(Category)
            .filter(
                func.lower(Category.category_name) == new_name.lower(),
                Category.id != category_id,
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Category '{new_name}' already exists.",
            )
        cat.category_name = new_name

    if payload.description is not None:
        cat.description = payload.description.strip()

    db.commit()
    all_cats = list_categories(db)
    for item in all_cats:
        if item.id == category_id:
            return item
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")


def delete_category(db: Session, category_id: UUID) -> None:
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    db.delete(cat)
    db.commit()
