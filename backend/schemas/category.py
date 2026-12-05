from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class CategoryBase(BaseModel):
    category_name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    category_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)


class CategoryRead(CategoryBase):
    id: UUID
    book_count: int = 0
    total_copies: int = 0
    available_copies: int = 0

    model_config = {"from_attributes": True}


class CategoryDistributionItem(BaseModel):
    category_id: Optional[UUID]
    category_name: str
    book_count: int
    total_copies: int
    available_copies: int


class CategoryListResponse(BaseModel):
    items: List[CategoryRead]
    total: int
