import ipaddress
import logging
import socket
from typing import Optional
from urllib.parse import urlparse
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
from sqlalchemy.orm import Session

from backend.config.database import SessionLocal, get_db
from backend.schemas.scanning import (
    ClassificationCorrectionRequest,
    ClassificationCorrectionResponse,
    DatabaseMatchResult,
    ExistingCatalogMatch,
    IpCameraSnapshotRequest,
    ScanProcessResponse,
    ScanningStatusResponse,
)
from backend.services.matching_service import match_ocr_book_in_database
from backend.utils.security import require_admin
from ml.classification import TARGET_CATEGORIES, save_operator_correction
from ml.pipeline import get_pipeline_health, process_book_cover_bytes

logger = logging.getLogger("smartlib.scanning")
MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

router = APIRouter(prefix="/api/scanning", tags=["AI Scanning"])


def _get_optional_db(request: Request):
    """Use overridden get_db in tests, or SessionLocal if DATABASE_URL is configured."""
    override = request.app.dependency_overrides.get(get_db)
    if override is not None:
        yield from override()
        return
    if SessionLocal is None:
        yield None
        return
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/status", response_model=ScanningStatusResponse)
def get_scanning_status():
    """Report live readiness of OpenCV, EasyOCR, and the Scikit-learn subject classifier."""
    health = get_pipeline_health()
    if health["ml_pipeline_ready"] and health["classifier_trained"]:
        msg = "OpenCV, EasyOCR, and trained Scikit-learn subject classifier are ready."
    elif health["ml_pipeline_ready"]:
        msg = (
            "OpenCV and EasyOCR are ready, but the subject classification model is not trained yet."
        )
    else:
        msg = health.get("easyocr_message") or "ML pipeline dependencies are not ready."

    return ScanningStatusResponse(
        ml_pipeline_ready=bool(health["ml_pipeline_ready"]),
        opencv_available=bool(health["opencv_available"]),
        easyocr_available=bool(health["easyocr_available"]),
        classifier_trained=bool(health["classifier_trained"]),
        message=msg,
    )


@router.post("/process", response_model=ScanProcessResponse)
async def process_book_cover(
    file: UploadFile = File(...),
    enable_external_lookup: bool = Form(default=True),
    db: Optional[Session] = Depends(_get_optional_db),
    _admin=Depends(require_admin),
):
    """
    Workflow strictly enforced:
      1. Validate uploaded image bytes (size <= 15 MB)
      2. OpenCV preprocessing & quality check
      3. Text region detection
      4. EasyOCR text extraction
      5. Structured metadata extraction & Google Books/Open Library verification
      6. Scikit-learn subject classification
      7. Post-OCR Supabase fuzzy/ISBN database matching & copy availability calculation
    """
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(image_bytes) > MAX_IMAGE_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded cover image exceeds the 15 MB limit.",
        )

    logger.info(
        "Processing uploaded cover image '%s' (%d bytes, external_lookup=%s)",
        file.filename,
        len(image_bytes),
        enable_external_lookup,
    )

    try:
        result = process_book_cover_bytes(
            image_bytes,
            enable_external_lookup=enable_external_lookup,
        )
    except ValueError as exc:
        logger.warning("Invalid image rejected for '%s': %s", file.filename, exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        logger.exception("Book cover recognition pipeline failed for '%s'", file.filename)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Book cover recognition pipeline failed: {exc}",
        ) from exc

    # Strictly AFTER OCR & identification: fuzzy/ISBN lookup against Supabase database
    db_match_raw = match_ocr_book_in_database(
        db,
        extracted_title=str(result.identified_book.get("title") or ""),
        extracted_author=str(result.identified_book.get("author") or ""),
        extracted_isbn=result.identified_book.get("isbn"),
        raw_ocr_lines=result.extracted_text,
    )
    db_match = DatabaseMatchResult(**db_match_raw)

    catalog_match: Optional[ExistingCatalogMatch] = None
    if db_match.matched_book is not None:
        catalog_match = ExistingCatalogMatch(
            book_id=UUID(db_match.matched_book.book_id),
            title=db_match.matched_book.title,
            isbn=db_match.matched_book.isbn,
            total_copies=db_match.matched_book.total_copies,
            available_copies=db_match.matched_book.available_copies,
        )

    matched_book = db_match.matched_book
    return ScanProcessResponse(
        extracted_title=str(result.identified_book.get("title") or ""),
        extracted_author=str(result.identified_book.get("author") or ""),
        extracted_isbn=result.identified_book.get("isbn"),
        confidence_score=float(
            matched_book.match_score
            if matched_book is not None
            else result.confidence_scores.get("overall", 0.0)
        ),
        matched_book_id=matched_book.book_id if matched_book is not None else None,
        database_match_status=db_match.match_status,
        available_copies=matched_book.available_copies if matched_book is not None else 0,
        total_copies=matched_book.total_copies if matched_book is not None else 0,
        processing_status=result.processing_status,
        extracted_text=result.extracted_text,
        identified_book=result.identified_book,
        predicted_subject=result.predicted_subject,
        predicted_category=result.predicted_category,
        confidence_scores=result.confidence_scores,
        requires_manual_verification=result.requires_manual_verification,
        classifier_trained=result.classifier_trained,
        quality_metrics=result.quality_metrics,
        detected_text_regions_count=result.detected_text_regions_count,
        identification_source=result.identification_source,
        match_certainty=result.match_certainty,
        top_category_predictions=result.top_category_predictions,
        existing_catalog_match=catalog_match,
        database_match=db_match,
        warnings=result.warnings,
        processing_time_ms=result.processing_time_ms,
    )


@router.post("/correction", response_model=ClassificationCorrectionResponse)
def submit_classification_correction(
    payload: ClassificationCorrectionRequest,
    _admin=Depends(require_admin),
):
    """Save an operator-corrected category label for future model retraining."""
    if payload.corrected_category not in TARGET_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"corrected_category must be one of: {', '.join(TARGET_CATEGORIES)}",
        )
    saved_path = save_operator_correction(
        title=payload.title,
        author=payload.author,
        description=payload.description,
        ocr_text=payload.ocr_text,
        predicted_category=payload.predicted_category,
        corrected_category=payload.corrected_category,
    )
    return ClassificationCorrectionResponse(
        saved=True,
        corrected_category=payload.corrected_category,
        dataset_path=str(saved_path),
    )


def _validate_lan_camera_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide a valid http:// or https:// camera snapshot URL (e.g., http://192.168.1.25:8080/shot.jpg).",
        )
    try:
        resolved_ip = socket.gethostbyname(parsed.hostname)
        ip_obj = ipaddress.ip_address(resolved_ip)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not resolve camera host '{parsed.hostname}': {exc}",
        ) from exc

    if not (ip_obj.is_private or ip_obj.is_loopback):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only local Wi-Fi LAN or loopback camera addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x, localhost) are permitted.",
        )
    return raw_url.strip()


@router.post("/ip-camera-snapshot")
async def fetch_ip_camera_snapshot(
    payload: IpCameraSnapshotRequest,
    _admin=Depends(require_admin),
):
    """Fetch a single JPEG/PNG frame from an Android Wi-Fi IP Camera app (e.g. IP Webcam /shot.jpg)."""
    target_url = _validate_lan_camera_url(payload.snapshot_url)
    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=False) as client:
            resp = await client.get(target_url)
            resp.raise_for_status()
            content_type = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip()
            if not content_type.startswith("image/"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Camera URL did not return an image (received '{content_type}'). Use a snapshot URL such as /shot.jpg.",
                )
            if len(resp.content) > MAX_IMAGE_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Camera snapshot exceeds 15 MB limit.",
                )
            return Response(content=resp.content, media_type=content_type)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Unable to reach Android Wi-Fi camera at '{target_url}': {exc}",
        ) from exc
