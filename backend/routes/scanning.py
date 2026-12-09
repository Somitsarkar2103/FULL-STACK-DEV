from dataclasses import asdict
import ipaddress
import logging
import os
from pathlib import Path
import socket
import sys
from typing import Any, Dict, Optional
from urllib.parse import urljoin, urlparse
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
from sqlalchemy.orm import Session

from backend.config.database import SessionLocal, get_db
from backend.config.settings import get_settings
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

logger = logging.getLogger("smartlib.scanning")
MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

TARGET_CATEGORIES = [
    "Computer Science",
    "Mathematics",
    "Physics",
    "Chemistry",
    "Electronics",
    "Mechanical Engineering",
    "Civil Engineering",
    "Electrical Engineering",
    "Data Science and AI",
    "Other",
]

router = APIRouter(prefix="/api/scanning", tags=["AI Scanning"])


_ML_NOT_CONFIGURED_DETAIL = (
    "Book scanning and OCR service is not configured for this deployment."
)


def _get_ml_service_url() -> str:
    """Return and validate the external ML service URL from env or settings."""
    raw = os.environ.get("ML_URL", "").strip() or get_settings().ml_url.strip()
    if not raw or any(tok in raw for tok in ("YOUR-ML-SERVICE-URL", "YOUR_", "CHANGE_ME")):
        return ""
    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        logger.error("Invalid ML_URL scheme or host configured.")
        return ""
    return raw


def _get_ml_headers() -> Dict[str, str]:
    key = os.environ.get("ML_API_KEY", "").strip() or get_settings().ml_api_key.strip()
    return {"X-ML-API-Key": key} if key else {}


def _import_local_ml_module(module_name: str):
    """Fallback lazy import for local single-process runs/tests when ML_URL is unset."""
    repo_root = str(Path(__file__).resolve().parents[2])
    if repo_root not in sys.path:
        sys.path.insert(0, repo_root)
    if module_name == "pipeline":
        from ml import pipeline

        return pipeline
    from ml import classification

    return classification


def _build_ml_endpoint(base_url: str, path: str) -> str:
    normalized = base_url if base_url.endswith("/") else f"{base_url}/"
    return urljoin(normalized, path.lstrip("/"))


async def check_ml_service_health() -> Dict[str, Any]:
    """Verify backend-to-ML connectivity without exposing private ML_URL details."""
    ml_url = _get_ml_service_url()
    if ml_url:
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(connect=3.0, read=5.0, write=3.0, pool=3.0)
            ) as client:
                resp = await client.get(
                    _build_ml_endpoint(ml_url, "health"),
                    headers=_get_ml_headers(),
                )
                resp.raise_for_status()
            return {
                "configured": True,
                "mode": "external",
                "reachable": True,
                "status": "ok",
            }
        except Exception as exc:
            logger.warning("ML service /health probe failed: %s", exc)
            return {
                "configured": True,
                "mode": "external",
                "reachable": False,
                "status": "unreachable",
            }

    try:
        pipeline = _import_local_ml_module("pipeline")
        health = pipeline.get_pipeline_health()
        return {
            "configured": bool(health.get("ml_pipeline_ready")),
            "mode": "local_inprocess",
            "reachable": bool(health.get("ml_pipeline_ready")),
            "status": "ok" if health.get("ml_pipeline_ready") else "degraded",
        }
    except ModuleNotFoundError:
        return {
            "configured": False,
            "mode": "unconfigured",
            "reachable": False,
            "status": "unconfigured",
        }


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
async def get_scanning_status():
    """Report live readiness of OpenCV, EasyOCR, and the Scikit-learn subject classifier."""
    ml_url = _get_ml_service_url()
    if ml_url:
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(connect=5.0, read=10.0, write=5.0, pool=5.0)
            ) as client:
                resp = await client.get(
                    _build_ml_endpoint(ml_url, "status"),
                    headers=_get_ml_headers(),
                )
                resp.raise_for_status()
                return ScanningStatusResponse(**resp.json())
        except Exception as exc:
            logger.warning("ML service /status check failed: %s", exc)
            return ScanningStatusResponse(
                ml_pipeline_ready=False,
                opencv_available=False,
                easyocr_available=False,
                classifier_trained=False,
                message="External ML recognition service is currently unavailable.",
            )

    try:
        pipeline = _import_local_ml_module("pipeline")
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_ML_NOT_CONFIGURED_DETAIL,
        ) from exc

    health = pipeline.get_pipeline_health()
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
    if file.content_type and file.content_type not in ("application/octet-stream",) and not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file type. Please upload PNG, JPG, or WEBP.",
        )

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

    ml_url = _get_ml_service_url()
    ml_data: Dict[str, Any]
    if ml_url:
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=90.0, write=30.0, pool=10.0)
            ) as client:
                resp = await client.post(
                    _build_ml_endpoint(ml_url, "process"),
                    headers=_get_ml_headers(),
                    files={
                        "file": (
                            file.filename or "cover.jpg",
                            image_bytes,
                            file.content_type or "image/jpeg",
                        )
                    },
                    data={"enable_external_lookup": str(enable_external_lookup).lower()},
                )
            if resp.status_code == status.HTTP_400_BAD_REQUEST:
                detail = resp.json().get("detail", "Invalid image.")
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)
            if resp.status_code == status.HTTP_413_REQUEST_ENTITY_TOO_LARGE:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Uploaded cover image exceeds ML service payload limit.",
                )
            resp.raise_for_status()
            ml_data = resp.json()
        except HTTPException:
            raise
        except httpx.TimeoutException as exc:
            logger.warning("ML service timed out processing '%s': %s", file.filename, exc)
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Book cover recognition timed out. Please retry in a few moments.",
            ) from exc
        except httpx.ConnectError as exc:
            logger.warning("Unable to connect to ML service for '%s': %s", file.filename, exc)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="External ML recognition service is temporarily unreachable.",
            ) from exc
        except Exception as exc:
            logger.exception("External ML service call failed for '%s'", file.filename)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Book cover recognition service returned an unexpected error.",
            ) from exc
    else:
        try:
            pipeline = _import_local_ml_module("pipeline")
            result = pipeline.process_book_cover_bytes(
                image_bytes,
                enable_external_lookup=enable_external_lookup,
            )
            ml_data = asdict(result)
        except ModuleNotFoundError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=_ML_NOT_CONFIGURED_DETAIL,
            ) from exc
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

    identified_book = ml_data.get("identified_book") or {}
    extracted_text = ml_data.get("extracted_text") or []
    confidence_scores = ml_data.get("confidence_scores") or {}

    # Strictly AFTER OCR & identification: fuzzy/ISBN lookup against Supabase database
    db_match_raw = match_ocr_book_in_database(
        db,
        extracted_title=str(identified_book.get("title") or ""),
        extracted_author=str(identified_book.get("author") or ""),
        extracted_isbn=identified_book.get("isbn"),
        raw_ocr_lines=extracted_text,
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
        extracted_title=str(identified_book.get("title") or ""),
        extracted_author=str(identified_book.get("author") or ""),
        extracted_isbn=identified_book.get("isbn"),
        confidence_score=float(
            matched_book.match_score
            if matched_book is not None
            else confidence_scores.get("overall", 0.0)
        ),
        matched_book_id=matched_book.book_id if matched_book is not None else None,
        database_match_status=db_match.match_status,
        available_copies=matched_book.available_copies if matched_book is not None else 0,
        total_copies=matched_book.total_copies if matched_book is not None else 0,
        processing_status=ml_data["processing_status"],
        extracted_text=extracted_text,
        identified_book=identified_book,
        predicted_subject=ml_data.get("predicted_subject"),
        predicted_category=ml_data.get("predicted_category"),
        confidence_scores=confidence_scores,
        requires_manual_verification=bool(ml_data.get("requires_manual_verification", False)),
        classifier_trained=bool(ml_data.get("classifier_trained", False)),
        quality_metrics=ml_data.get("quality_metrics") or {},
        detected_text_regions_count=int(ml_data.get("detected_text_regions_count", 0)),
        identification_source=str(ml_data.get("identification_source") or "none"),
        match_certainty=str(ml_data.get("match_certainty") or "low"),
        top_category_predictions=ml_data.get("top_category_predictions") or [],
        existing_catalog_match=catalog_match,
        database_match=db_match,
        warnings=ml_data.get("warnings") or [],
        processing_time_ms=int(ml_data.get("processing_time_ms", 0)),
    )


@router.post("/correction", response_model=ClassificationCorrectionResponse)
async def submit_classification_correction(
    payload: ClassificationCorrectionRequest,
    _admin=Depends(require_admin),
):
    """Save an operator-corrected category label for future model retraining."""
    if payload.corrected_category not in TARGET_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"corrected_category must be one of: {', '.join(TARGET_CATEGORIES)}",
        )

    ml_url = _get_ml_service_url()
    if ml_url:
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(connect=5.0, read=15.0, write=5.0, pool=5.0)
            ) as client:
                resp = await client.post(
                    _build_ml_endpoint(ml_url, "correction"),
                    headers=_get_ml_headers(),
                    json=payload.model_dump(),
                )
                resp.raise_for_status()
                return ClassificationCorrectionResponse(**resp.json())
        except httpx.TimeoutException as exc:
            logger.warning("ML service timed out saving correction: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="ML correction service timed out.",
            ) from exc
        except Exception as exc:
            logger.warning("Unable to record correction in ML service: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to record correction in external ML service.",
            ) from exc

    try:
        classification = _import_local_ml_module("classification")
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_ML_NOT_CONFIGURED_DETAIL,
        ) from exc
    saved_path = classification.save_operator_correction(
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
