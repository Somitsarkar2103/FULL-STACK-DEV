"""Internal FastAPI service entrypoint for SmartLib AI OCR & ML pipeline."""

from pathlib import Path
import sys
import types
from typing import List, Optional

# Allow `from ml.*` imports to resolve when deployed standalone with root="ml" on Vercel
_ML_DIR = Path(__file__).resolve().parent
try:
    import ml as _ml_pkg  # noqa: F401
except ModuleNotFoundError:
    _pkg = types.ModuleType("ml")
    _pkg.__path__ = [str(_ML_DIR)]
    _pkg.__package__ = "ml"
    _pkg.__file__ = str(_ML_DIR / "__init__.py")
    sys.modules["ml"] = _pkg

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from ml.classification import TARGET_CATEGORIES, save_operator_correction
from ml.pipeline import get_pipeline_health, process_book_cover_bytes

app = FastAPI(
    title="SmartLib AI ML Service",
    version="1.0.0",
    description="Internal OCR, metadata extraction, and academic subject classification service.",
)
MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB


class CorrectionPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    author: str = Field(default="", max_length=300)
    description: str = Field(default="")
    ocr_text: List[str] = Field(default_factory=list)
    predicted_category: Optional[str] = None
    corrected_category: str = Field(..., min_length=1, max_length=100)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ml"}


@app.get("/status")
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


@app.post("/process")
async def process_cover(
    file: UploadFile = File(...),
    enable_external_lookup: bool = Form(default=True),
):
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


@app.post("/correction")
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
