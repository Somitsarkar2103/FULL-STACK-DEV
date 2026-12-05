from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field


CopyStatusLiteral = Literal["Available", "Issued"]
BookAvailabilityStatus = Literal["Available", "Unavailable"]


class BookCopyRead(BaseModel):
    id: UUID
    book_id: UUID
    status: CopyStatusLiteral
    created_at: datetime

    model_config = {"from_attributes": True}


class BookBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    author: str = Field(..., min_length=1, max_length=300)
    publisher: str = Field(default="", max_length=200)
    isbn: str = Field(..., min_length=5, max_length=32)
    category_id: Optional[UUID] = None
    description: str = Field(default="")
    cover_image_url: str = Field(default="")


class BookCreate(BookBase):
    initial_copies: int = Field(default=1, ge=1, le=100)


class BookUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
    author: Optional[str] = Field(default=None, min_length=1, max_length=300)
    publisher: Optional[str] = Field(default=None, max_length=200)
    isbn: Optional[str] = Field(default=None, min_length=5, max_length=32)
    category_id: Optional[UUID] = None
    description: Optional[str] = None
    cover_image_url: Optional[str] = None


class BookRead(BookBase):
    id: UUID
    category_name: Optional[str] = None
    created_at: datetime
    total_copies: int
    available_copies: int
    unavailable_copies: int
    status: BookAvailabilityStatus
    copies: List[BookCopyRead] = []

    model_config = {"from_attributes": True}


class BookListResponse(BaseModel):
    items: List[BookRead]
    total: int
    page: int
    page_size: int
