from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class ScanningStatusResponse(BaseModel):
    ml_pipeline_ready: bool
    opencv_available: bool = False
    easyocr_available: bool = False
    classifier_trained: bool
    message: str


class ExistingCatalogMatch(BaseModel):
    book_id: UUID
    title: str
    isbn: str
    total_copies: int
    available_copies: int


class DatabaseMatchedBook(BaseModel):
    book_id: str
    title: str
    author: str
    publisher: str
    isbn: str
    category_name: Optional[str] = None
    cover_image_url: str = ""
    total_copies: int
    available_copies: int
    issued_copies: int
    status: Literal["Available", "Unavailable"]
    match_score: float
    matched_by: str


class DatabaseMatchResult(BaseModel):
    database_checked: bool
    match_status: Literal["matched", "multiple_matches", "not_found", "database_unavailable"]
    matched_book: Optional[DatabaseMatchedBook] = None
    candidate_matches: List[DatabaseMatchedBook] = []
    message: str = ""


class ScanProcessResponse(BaseModel):
    # Stage 5 structured recognition contract
    extracted_title: str = ""
    extracted_author: str = ""
    extracted_isbn: Optional[str] = None
    confidence_score: float = 0.0
    matched_book_id: Optional[str] = None
    database_match_status: str = "not_found"
    available_copies: int = 0
    total_copies: int = 0

    # Detailed pipeline & UI compatibility fields
    processing_status: str
    extracted_text: List[str] = []
    identified_book: Dict[str, Any] = {}
    predicted_subject: Optional[str] = None
    predicted_category: Optional[str] = None
    confidence_scores: Dict[str, float] = {}
    requires_manual_verification: bool = True
    classifier_trained: bool = False
    quality_metrics: Dict[str, Any] = {}
    detected_text_regions_count: int = 0
    identification_source: str = "ocr_only"
    match_certainty: str = "unmatched"
    top_category_predictions: List[Dict[str, Any]] = []
    existing_catalog_match: Optional[ExistingCatalogMatch] = None
    database_match: Optional[DatabaseMatchResult] = None
    warnings: List[str] = []
    processing_time_ms: int = 0


class ClassificationCorrectionRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    author: str = Field(default="", max_length=300)
    description: str = Field(default="")
    ocr_text: List[str] = Field(default_factory=list)
    predicted_category: Optional[str] = None
    corrected_category: str = Field(..., min_length=2, max_length=120)


class ClassificationCorrectionResponse(BaseModel):
    saved: bool
    corrected_category: str
    dataset_path: str


class IpCameraSnapshotRequest(BaseModel):
    snapshot_url: str = Field(..., min_length=10, max_length=500)
