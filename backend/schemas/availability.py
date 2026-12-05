from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field

from backend.schemas.book import BookAvailabilityStatus, BookCopyRead
from backend.schemas.category import CategoryDistributionItem


class AddCopiesRequest(BaseModel):
    count: int = Field(default=1, ge=1, le=50)


class UpdateCopyStatusRequest(BaseModel):
    status: Literal["Available", "Issued"]
    student_id: Optional[UUID] = None


class BookAvailabilitySummary(BaseModel):
    book_id: UUID
    title: str
    author: str
    isbn: str
    category_id: Optional[UUID]
    category_name: Optional[str]
    cover_image_url: str
    total_copies: int
    available_copies: int
    unavailable_copies: int
    status: BookAvailabilityStatus
    copies: List[BookCopyRead]


class DashboardStatsResponse(BaseModel):
    total_books: int
    total_copies: int
    available_copies: int
    unavailable_copies: int
    category_distribution: List[CategoryDistributionItem]
