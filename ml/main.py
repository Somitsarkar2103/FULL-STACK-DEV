"""External FastAPI service entrypoint for SmartLib AI OCR & ML pipeline."""

import hmac
import os
from pathlib import Path
import sys
import types
from typing import List, Optional

# Constrain BLAS/OpenMP thread arenas for 1 vCPU / 2 GiB Cloud Run containers
for _env_key, _env_val in (
    ("OMP_NUM_THREADS", "1"),
    ("OPENBLAS_NUM_THREADS", "1"),
    ("MKL_NUM_THREADS", "1"),
    ("NUMEXPR_NUM_THREADS", "1"),
    ("VECLIB_MAXIMUM_THREADS", "1"),
):
    os.environ.setdefault(_env_key, _env_val)

# Allow `from ml.*` imports to resolve when deployed standalone (e.g. Docker WORKDIR=/app)
_ML_DIR = Path(__file__).resolve().parent
try:
    import ml as _ml_pkg  # noqa: F401
except ModuleNotFoundError:
    _pkg = types.ModuleType("ml")
    _pkg.__path__ = [str(_ML_DIR)]
    _pkg.__package__ = "ml"
    _pkg.__file__ = str(_ML_DIR / "__init__.py")
    sys.modules["ml"] = _pkg

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ml.classification import TARGET_CATEGORIES, save_operator_correction
from ml.pipeline import get_pipeline_health, process_book_cover_bytes

app = FastAPI(
    title="SmartLib AI ML Service",
    version="1.0.0",
    description="Standalone OCR, metadata extraction, and academic subject classification service.",
)
MAX_IMAGE_UPLOAD_BYTES = int(os.environ.get("MAX_IMAGE_UPLOAD_MB", "15")) * 1024 * 1024

_raw_cors = os.environ.get("CORS_ORIGINS", "")
_cors_origins = [o.strip() for o in _raw_cors.split(",") if o.strip()]
if _cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )


def verify_ml_api_key(x_ml_api_key: Optional[str] = Header(default=None)) -> None:
    """Protect ML endpoints with shared secret when ML_API_KEY is configured."""
    expected = os.environ.get("ML_API_KEY", "").strip()
    if not expected:
        return
    provided = (x_ml_api_key or "").strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing ML service API key.",
        )


class CorrectionPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    author: str = Field(default="", max_length=300)
    description: str = Field(default="")
    ocr_text: List[str] = Field(default_factory=list)
    predicted_category: Optional[str] = None
    corrected_category: str = Field(..., min_length=1, max_length=100)


@app.get("/health")
def health():
    health_data = get_pipeline_health()
    return {
        "status": "ok" if health_data["ml_pipeline_ready"] else "degraded",
        "service": "ml",
        "ml_pipeline_ready": bool(health_data["ml_pipeline_ready"]),
    }


@app.get("/status", dependencies=[Depends(verify_ml_api_key)])
def pipeline_status():
    health_data = get_pipeline_health()
    if health_data["ml_pipeline_ready"] and health_data["classifier_trained"]:
        msg = "OpenCV, EasyOCR, and trained Scikit-learn subject classifier are ready."
    elif health_data["ml_pipeline_ready"]:
        msg = "OpenCV and EasyOCR are ready, but the subject classification model is not trained yet."
    else:
        msg = health_data.get("easyocr_message") or "ML pipeline dependencies are not ready."

    return {
        "ml_pipeline_ready": bool(health_data["ml_pipeline_ready"]),
        "opencv_available": bool(health_data["opencv_available"]),
        "easyocr_available": bool(health_data["easyocr_available"]),
        "classifier_trained": bool(health_data["classifier_trained"]),
        "message": msg,
    }


@app.post("/process", dependencies=[Depends(verify_ml_api_key)])
async def process_cover(
    file: UploadFile = File(...),
    enable_external_lookup: bool = Form(default=True),
):
    if (
        file.content_type
        and file.content_type != "application/octet-stream"
        and not file.content_type.startswith("image/")
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file type. Upload PNG, JPG, or WEBP.",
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
            detail="Uploaded cover image exceeds maximum allowed size.",
        )

    try:
        result = process_book_cover_bytes(
            image_bytes,
            enable_external_lookup=enable_external_lookup,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Book cover recognition pipeline failed: {exc}",
        ) from exc

    return {
        "processing_status": result.processing_status,
        "extracted_text": result.extracted_text,
        "identified_book": result.identified_book,
        "predicted_subject": result.predicted_subject,
        "predicted_category": result.predicted_category,
        "confidence_scores": result.confidence_scores,
        "requires_manual_verification": result.requires_manual_verification,
        "classifier_trained": result.classifier_trained,
        "quality_metrics": result.quality_metrics,
        "detected_text_regions_count": result.detected_text_regions_count,
        "identification_source": result.identification_source,
        "match_certainty": result.match_certainty,
        "top_category_predictions": result.top_category_predictions,
        "warnings": result.warnings,
        "processing_time_ms": result.processing_time_ms,
    }


@app.post("/correction", dependencies=[Depends(verify_ml_api_key)])
def log_correction(payload: CorrectionPayload):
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
    return {
        "saved": True,
        "corrected_category": payload.corrected_category,
        "dataset_path": str(saved_path),
    }
