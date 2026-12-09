from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.config.database import Base, get_db
from backend.main import app


def _load_font(size: int):
    for candidate in [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ]:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default(size=size)


def _render_test_book_cover_png() -> bytes:
    """Render a realistic high-resolution PNG book cover image with clear typography and ISBN."""
    img = Image.new("RGB", (900, 1250), color=(20, 42, 96))
    draw = ImageDraw.Draw(img)

    # Subtle accent bar
    draw.rectangle([(0, 0), (36, 1250)], fill=(12, 24, 58))
    draw.rectangle([(80, 110), (820, 124)], fill=(99, 102, 241))

    title_font = _load_font(68)
    edition_font = _load_font(34)
    author_font = _load_font(38)
    pub_font = _load_font(36)
    isbn_font = _load_font(34)

    draw.text((90, 170), "FOURTH EDITION", fill=(199, 210, 254), font=edition_font)
    draw.text((90, 260), "Introduction to", fill=(255, 255, 255), font=title_font)
    draw.text((90, 345), "Algorithms", fill=(255, 255, 255), font=title_font)

    draw.rectangle([(90, 470), (420, 480)], fill=(129, 140, 248))
    draw.text((90, 540), "by Thomas H. Cormen,", fill=(226, 232, 240), font=author_font)
    draw.text((90, 595), "Charles E. Leiserson", fill=(226, 232, 240), font=author_font)

    # White bottom ISBN & publisher card
    draw.rectangle([(80, 920), (820, 1160)], fill=(248, 250, 252))
    draw.text((115, 955), "The MIT Press", fill=(15, 23, 42), font=pub_font)
    draw.text((115, 1045), "ISBN 978-0262046305", fill=(15, 23, 42), font=isbn_font)

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _render_blank_png() -> bytes:
    img = Image.new("RGB", (600, 800), color=(250, 250, 250))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def scanning_client():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/admin/register",
            json={
                "name": "Dr. Elena Vance",
                "email": "scanner-admin@university.edu",
                "password": "ScannerPassword123!",
            },
        )
        assert reg.status_code == 201, reg.text
        token = reg.json()["access_token"]
        yield client, {"Authorization": f"Bearer {token}"}

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_scanning_status_reports_real_readiness(scanning_client):
    client, _ = scanning_client
    res = client.get("/api/scanning/status")
    assert res.status_code == 200
    body = res.json()
    assert body["opencv_available"] is True
    assert body["easyocr_available"] is True
    assert body["classifier_trained"] is True
    assert body["ml_pipeline_ready"] is True


def test_real_book_cover_upload_ocr_and_classification(scanning_client):
    client, headers = scanning_client
    png_bytes = _render_test_book_cover_png()

    res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("uploaded_cover.png", png_bytes, "image/png")},
        data={"enable_external_lookup": "true"},
    )
    assert res.status_code == 200, res.text
    data = res.json()

    joined_ocr = " ".join(data["extracted_text"]).lower()
    assert "algorithms" in joined_ocr
    assert "cormen" in joined_ocr or "mit" in joined_ocr
    assert data["detected_text_regions_count"] > 0
    assert data["identified_book"]["isbn"] == "9780262046305"
    assert "algorithms" in data["identified_book"]["title"].lower()
    assert data["classifier_trained"] is True
    assert data["predicted_category"] == "Computer Science"
    assert data["confidence_scores"]["ocr"] > 0.4
    assert data["confidence_scores"]["classification"] > 0.25


def test_operator_correction_logging(scanning_client, tmp_path, monkeypatch):
    import ml.classification as cls_mod

    temp_file = tmp_path / "operator_corrections.jsonl"
    monkeypatch.setattr(cls_mod, "CORRECTIONS_PATH", temp_file)

    client, headers = scanning_client
    res = client.post(
        "/api/scanning/correction",
        headers=headers,
        json={
            "title": "Signals and Systems",
            "author": "Alan V. Oppenheim",
            "description": "Fourier and Laplace transforms",
            "ocr_text": ["SIGNALS AND SYSTEMS", "OPPENHEIM"],
            "predicted_category": "Electronics",
            "corrected_category": "Electrical Engineering",
        },
    )
    assert res.status_code == 200, res.text
    assert res.json()["saved"] is True
    assert temp_file.exists()
    assert "Electrical Engineering" in temp_file.read_text(encoding="utf-8")


def _render_custom_cover_png(title_lines: list[str], author: str, publisher: str, isbn_line: str = "") -> bytes:
    img = Image.new("RGB", (900, 1250), color=(24, 52, 108))
    draw = ImageDraw.Draw(img)
    title_font = _load_font(62)
    author_font = _load_font(36)
    pub_font = _load_font(34)

    y = 220
    for line in title_lines:
        draw.text((85, y), line, fill=(255, 255, 255), font=title_font)
        y += 84

    draw.text((85, y + 70), author, fill=(226, 232, 240), font=author_font)
    draw.rectangle([(80, 930), (820, 1160)], fill=(248, 250, 252))
    draw.text((115, 960), publisher, fill=(15, 23, 42), font=pub_font)
    if isbn_line:
        draw.text((115, 1045), isbn_line, fill=(15, 23, 42), font=pub_font)

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_post_ocr_database_matching_exact_unknown_and_similar(scanning_client):
    client, headers = scanning_client

    # Register books in DB: 1 exact match target (2 copies, 1 issued -> 1 avail, 1 issued) + 2 similar titles
    cat_res = client.post(
        "/api/categories",
        headers=headers,
        json={"category_name": "Computer Science", "description": "Computing"},
    )
    cat_id = cat_res.json()["id"]

    b_algo = client.post(
        "/api/books",
        headers=headers,
        json={
            "title": "Introduction to Algorithms",
            "author": "Thomas H. Cormen",
            "publisher": "MIT Press",
            "isbn": "9780262046305",
            "category_id": cat_id,
            "description": "Algorithms textbook",
            "initial_copies": 2,
        },
    ).json()

    # Mark 1 copy as Issued so we verify 1 Available / 1 Issued
    first_copy_id = b_algo["copies"][0]["id"]
    client.patch(
        f"/api/availability/copies/{first_copy_id}",
        headers=headers,
        json={"status": "Issued"},
    )

    # Register two similar titles for ambiguity testing
    client.post(
        "/api/books",
        headers=headers,
        json={
            "title": "Engineering Mathematics Volume I",
            "author": "B. S. Grewal",
            "publisher": "Khanna Publishers",
            "isbn": "9788174091956",
            "initial_copies": 3,
        },
    )
    client.post(
        "/api/books",
        headers=headers,
        json={
            "title": "Engineering Mathematics Volume II",
            "author": "B. S. Grewal",
            "publisher": "Khanna Publishers",
            "isbn": "9788174091957",
            "initial_copies": 2,
        },
    )

    # 1. Existing book match via real EasyOCR on Algorithms cover
    algo_res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("algo.png", _render_test_book_cover_png(), "image/png")},
        data={"enable_external_lookup": "false"},
    )
    assert algo_res.status_code == 200, algo_res.text
    algo_db = algo_res.json()["database_match"]
    assert algo_db["database_checked"] is True
    assert algo_db["match_status"] == "matched"
    assert algo_db["matched_book"]["book_id"] == b_algo["id"]
    assert algo_db["matched_book"]["total_copies"] == 2
    assert algo_db["matched_book"]["available_copies"] == 1
    assert algo_db["matched_book"]["issued_copies"] == 1
    assert algo_db["matched_book"]["status"] == "Available"

    # 2. Unknown book (Quantum Mechanics) -> must return not_found, NEVER another DB book
    unknown_png = _render_custom_cover_png(
        ["Principles of", "Quantum Mechanics"],
        "by R. Shankar",
        "Springer",
        "ISBN 978-0306447907",
    )
    unk_res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("quantum.png", unknown_png, "image/png")},
        data={"enable_external_lookup": "false"},
    )
    assert unk_res.status_code == 200, unk_res.text
    unk_data = unk_res.json()
    assert "quantum" in " ".join(unk_data["extracted_text"]).lower()
    assert unk_data["database_match"]["match_status"] == "not_found"
    assert unk_data["database_match"]["matched_book"] is None

    # 3. Ambiguous similar titles without ISBN -> returns multiple_matches for manual confirmation
    ambig_png = _render_custom_cover_png(
        ["Engineering", "Mathematics"],
        "by B. S. Grewal",
        "Khanna Publishers",
    )
    ambig_res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("eng_math.png", ambig_png, "image/png")},
        data={"enable_external_lookup": "false"},
    )
    assert ambig_res.status_code == 200, ambig_res.text
    ambig_db = ambig_res.json()["database_match"]
    assert ambig_db["match_status"] == "multiple_matches"
    assert ambig_db["matched_book"] is None
    assert len(ambig_db["candidate_matches"]) == 2


def test_ip_camera_snapshot_security_checks(scanning_client):
    client, headers = scanning_client

    # Unauthenticated request rejected
    unauth = client.post(
        "/api/scanning/ip-camera-snapshot",
        json={"snapshot_url": "http://192.168.1.50:8080/shot.jpg"},
    )
    assert unauth.status_code == 401

    # Public IP rejected (SSRF protection)
    pub = client.post(
        "/api/scanning/ip-camera-snapshot",
        headers=headers,
        json={"snapshot_url": "http://8.8.8.8/shot.jpg"},
    )
    assert pub.status_code == 403


def test_blank_image_returns_honest_no_text_detected(scanning_client):
    client, headers = scanning_client
    blank_bytes = _render_blank_png()

    res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("blank.png", blank_bytes, "image/png")},
        data={"enable_external_lookup": "false"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["processing_status"] == "no_text_detected"
    assert data["extracted_text"] == []
    assert data["identified_book"]["title"] == ""
    assert data["identified_book"]["isbn"] is None
    assert data["requires_manual_verification"] is True


def test_invalid_image_returns_400(scanning_client):
    client, headers = scanning_client
    res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("not_an_image.txt", b"hello world", "text/plain")},
    )
    assert res.status_code == 400


def test_ml_url_service_binding_forwarding(scanning_client, monkeypatch):
    """Verify backend routes /api/scanning/* and /api/health cleanly to external ML_URL with ML_API_KEY."""
    import httpx
    from ml.main import app as ml_app

    client, headers = scanning_client
    monkeypatch.setenv("ML_URL", "https://ml-secret-host.internal")
    monkeypatch.setenv("ML_API_KEY", "test-shared-ml-secret")

    # Direct unauthenticated call to ML /status must be rejected when ML_API_KEY is active
    ml_direct = TestClient(ml_app)
    assert ml_direct.get("/health").status_code == 200
    assert ml_direct.get("/status").status_code == 401

    real_async_client = httpx.AsyncClient

    class _BoundAsyncClient(real_async_client):
        def __init__(self, *args, **kwargs):
            kwargs.setdefault("transport", httpx.ASGITransport(app=ml_app))
            super().__init__(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", _BoundAsyncClient)

    health_res = client.get("/api/health")
    assert health_res.status_code == 200, health_res.text
    health_json = health_res.json()
    assert health_json["ml_service"]["configured"] is True
    assert health_json["ml_service"]["mode"] == "external"
    assert health_json["ml_service"]["reachable"] is True
    assert "ml-secret-host" not in health_res.text

    status_res = client.get("/api/scanning/status")
    assert status_res.status_code == 200, status_res.text
    assert status_res.json()["ml_pipeline_ready"] is True

    blank_res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("blank.png", _render_blank_png(), "image/png")},
        data={"enable_external_lookup": "false"},
    )
    assert blank_res.status_code == 200, blank_res.text
    assert blank_res.json()["processing_status"] == "no_text_detected"


def test_ml_service_unreachable_returns_503_without_leaking_url(scanning_client, monkeypatch):
    import httpx

    client, headers = scanning_client
    monkeypatch.setenv("ML_URL", "https://private-ml-secret.internal:9999")
    monkeypatch.setenv("ML_API_KEY", "super-secret-ml-key")

    class _FailingAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def get(self, *args, **kwargs):
            raise httpx.ConnectError("connection refused")

        async def post(self, *args, **kwargs):
            raise httpx.ConnectError("connection refused")

    monkeypatch.setattr(httpx, "AsyncClient", _FailingAsyncClient)

    res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("blank.png", _render_blank_png(), "image/png")},
    )
    assert res.status_code == 503
    assert "private-ml-secret" not in res.text
    assert "super-secret-ml-key" not in res.text


def test_optional_ml_unconfigured_mode_returns_503_and_keeps_core_api_working(
    scanning_client, monkeypatch
):
    """
    Simulate deploying backend alone on Vercel without ML_URL, ML_API_KEY, or local ml/:
    - Core health, catalog, categories, availability, and auth enforcement remain 200 / 401.
    - Scanning endpoints remain protected by admin auth and return sanitized HTTP 503.
    """
    from backend.routes import scanning as scanning_route

    client, headers = scanning_client
    monkeypatch.delenv("ML_URL", raising=False)
    monkeypatch.delenv("ML_API_KEY", raising=False)

    def _missing_ml(_name: str):
        raise ModuleNotFoundError("No module named 'ml'")

    monkeypatch.setattr(scanning_route, "_import_local_ml_module", _missing_ml)

    # Health endpoints report ml_service unconfigured without failing DB/app health
    for path in ("/health", "/api/health"):
        h = client.get(path)
        assert h.status_code == 200, h.text
        body = h.json()
        assert body["ml_service"] == {
            "configured": False,
            "mode": "unconfigured",
            "reachable": False,
            "status": "unconfigured",
        }
        assert "ML_URL" not in h.text and "JWT" not in h.text

    # Core APIs work normally without ML configured
    assert client.get("/api/books").status_code == 200
    assert client.get("/api/categories").status_code == 200
    assert client.get("/api/availability/stats").status_code == 200

    # Authentication is never bypassed when ML is unconfigured
    assert client.post(
        "/api/scanning/process",
        files={"file": ("blank.png", _render_blank_png(), "image/png")},
    ).status_code == 401
    assert client.post(
        "/api/scanning/correction",
        json={
            "title": "Test",
            "author": "Author",
            "description": "",
            "ocr_text": [],
            "predicted_category": "Other",
            "corrected_category": "Computer Science",
        },
    ).status_code == 401

    # Authenticated scanning endpoints return sanitized HTTP 503
    s_res = client.get("/api/scanning/status")
    assert s_res.status_code == 503
    assert "not configured" in s_res.json()["detail"].lower()

    p_res = client.post(
        "/api/scanning/process",
        headers=headers,
        files={"file": ("blank.png", _render_blank_png(), "image/png")},
    )
    assert p_res.status_code == 503
    assert "not configured" in p_res.json()["detail"].lower()

    c_res = client.post(
        "/api/scanning/correction",
        headers=headers,
        json={
            "title": "Test",
            "author": "Author",
            "description": "",
            "ocr_text": [],
            "predicted_category": "Other",
            "corrected_category": "Computer Science",
        },
    )
    assert c_res.status_code == 503
    assert "not configured" in c_res.json()["detail"].lower()
