import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.config.database import Base, get_db
from backend.main import app
from backend.models import Transaction


@pytest.fixture()
def client():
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
    with TestClient(app) as test_client:
        yield test_client, TestingSessionLocal
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def _register_admin(client: TestClient) -> str:
    res = client.post(
        "/api/auth/admin/register",
        json={
            "name": "Dr. Elena Vance",
            "email": "elena@university.edu",
            "password": "StrongPassword123!",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def _register_student(client: TestClient) -> tuple[str, str]:
    res = client.post(
        "/api/auth/student/register",
        json={
            "name": "Aarav Sharma",
            "email": "aarav@university.edu",
            "student_id": "STU-2026-041",
            "password": "StudentPass123!",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["user"]["id"]


def test_health_and_scanning_status(client):
    test_client, _ = client
    res = test_client.get("/health")
    assert res.status_code == 200
    assert "database_connected" in res.json()

    scan_res = test_client.get("/api/scanning/status")
    assert scan_res.status_code == 200
    assert scan_res.json()["ml_pipeline_ready"] is True
    assert scan_res.json()["classifier_trained"] is True


def test_full_library_crud_search_availability_and_rbac(client):
    test_client, SessionLocal = client

    admin_token = _register_admin(test_client)
    student_token, student_uuid = _register_student(test_client)

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    student_headers = {"Authorization": f"Bearer {student_token}"}

    # Verify /me for both roles
    assert test_client.get("/api/auth/me", headers=admin_headers).json()["role"] == "admin"
    assert test_client.get("/api/auth/me", headers=student_headers).json()["role"] == "student"

    # Student must be forbidden from creating categories or books
    forbidden_cat = test_client.post(
        "/api/categories",
        json={"category_name": "Unauthorized", "description": "Should fail"},
        headers=student_headers,
    )
    assert forbidden_cat.status_code == 403

    # Admin creates categories
    cat_cs = test_client.post(
        "/api/categories",
        json={"category_name": "Computer Science", "description": "Algorithms and systems"},
        headers=admin_headers,
    )
    assert cat_cs.status_code == 201
    cs_id = cat_cs.json()["id"]

    cat_math = test_client.post(
        "/api/categories",
        json={"category_name": "Mathematics", "description": "Linear algebra and calculus"},
        headers=admin_headers,
    )
    assert cat_math.status_code == 201
    math_id = cat_math.json()["id"]

    # Update category
    upd_cat = test_client.put(
        f"/api/categories/{math_id}",
        json={"description": "Linear algebra, calculus, and discrete math"},
        headers=admin_headers,
    )
    assert upd_cat.status_code == 200
    assert "discrete math" in upd_cat.json()["description"]

    # Admin adds books with physical copies
    b1 = test_client.post(
        "/api/books",
        json={
            "title": "Introduction to Algorithms",
            "author": "Thomas H. Cormen",
            "publisher": "MIT Press",
            "isbn": "978-0262046305",
            "category_id": cs_id,
            "description": "Algorithms and complexity textbook",
            "cover_image_url": "",
            "initial_copies": 2,
        },
        headers=admin_headers,
    )
    assert b1.status_code == 201, b1.text
    b1_data = b1.json()
    assert b1_data["total_copies"] == 2
    assert b1_data["available_copies"] == 2
    assert b1_data["status"] == "Available"

    # Duplicate ISBN rejected
    dup = test_client.post(
        "/api/books",
        json={
            "title": "Duplicate",
            "author": "Someone",
            "isbn": "978-0262046305",
            "initial_copies": 1,
        },
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Add second book
    b2 = test_client.post(
        "/api/books",
        json={
            "title": "Linear Algebra Done Right",
            "author": "Sheldon Axler",
            "publisher": "Springer",
            "isbn": "978-3031410253",
            "category_id": math_id,
            "description": "Vector spaces and eigenvalues",
            "initial_copies": 1,
        },
        headers=admin_headers,
    )
    assert b2.status_code == 201
    b2_id = b2.json()["id"]

    # Search by title, author, isbn, subject
    assert test_client.get("/api/books/search?title=Algorithms").json()["total"] == 1
    assert test_client.get("/api/books/search?author=Axler").json()["total"] == 1
    assert test_client.get("/api/books/search?isbn=978-0262046305").json()["total"] == 1
    assert test_client.get("/api/books/search?subject=eigenvalues").json()["total"] == 1

    # Add 1 more copy to Book 1 -> 3 total, 3 available
    add_copy_res = test_client.post(
        f"/api/availability/books/{b1_data['id']}/copies",
        json={"count": 1},
        headers=admin_headers,
    )
    assert add_copy_res.status_code == 201
    assert add_copy_res.json()["total_copies"] == 3
    assert add_copy_res.json()["available_copies"] == 3

    # Student cannot modify copy status
    b2_copy_id = b2.json()["copies"][0]["id"]
    assert (
        test_client.patch(
            f"/api/availability/copies/{b2_copy_id}",
            json={"status": "Issued"},
            headers=student_headers,
        ).status_code
        == 403
    )

    # Admin marks Book 2's sole copy as Issued -> Book 2 status becomes Unavailable
    issue_res = test_client.patch(
        f"/api/availability/copies/{b2_copy_id}",
        json={"status": "Issued", "student_id": student_uuid},
        headers=admin_headers,
    )
    assert issue_res.status_code == 200
    assert issue_res.json()["status"] == "Issued"

    b2_avail = test_client.get(f"/api/availability/books/{b2_id}").json()
    assert b2_avail["available_copies"] == 0
    assert b2_avail["unavailable_copies"] == 1
    assert b2_avail["status"] == "Unavailable"

    # Available-only search excludes Book 2
    avail_search = test_client.get("/api/books/search?available_only=true").json()
    assert avail_search["total"] == 1
    assert avail_search["items"][0]["id"] == b1_data["id"]

    # Dashboard stats reflect exact DB counts (2 books, 4 copies, 3 available, 1 unavailable)
    stats = test_client.get("/api/availability/stats").json()
    assert stats["total_books"] == 2
    assert stats["total_copies"] == 4
    assert stats["available_copies"] == 3
    assert stats["unavailable_copies"] == 1
    assert len(stats["category_distribution"]) == 2

    # Return copy -> Book 2 becomes Available again and Transaction marked Returned
    ret_res = test_client.patch(
        f"/api/availability/copies/{b2_copy_id}",
        json={"status": "Available"},
        headers=admin_headers,
    )
    assert ret_res.status_code == 200
    assert test_client.get(f"/api/books/{b2_id}").json()["status"] == "Available"

    with SessionLocal() as db:
        tx = (
            db.query(Transaction)
            .filter(Transaction.book_copy_id == uuid.UUID(b2_copy_id))
            .first()
        )
        assert tx is not None
        assert tx.status == "Returned"
        assert tx.return_date is not None

    # Verify admin and student login endpoints
    assert (
        test_client.post(
            "/api/auth/admin/login",
            json={"email": "elena@university.edu", "password": "StrongPassword123!"},
        ).status_code
        == 200
    )
    assert (
        test_client.post(
            "/api/auth/student/login",
            json={"email": "aarav@university.edu", "password": "StudentPass123!"},
        ).status_code
        == 200
    )

    # Delete category -> book remains with null category_id
    assert (
        test_client.delete(f"/api/categories/{cs_id}", headers=admin_headers).status_code
        == 204
    )
    b1_after = test_client.get(f"/api/books/{b1_data['id']}").json()
    assert b1_after["category_id"] is None

    # Update & delete book
    upd_book = test_client.put(
        f"/api/books/{b2_id}",
        json={"publisher": "Springer International"},
        headers=admin_headers,
    )
    assert upd_book.status_code == 200
    assert upd_book.json()["publisher"] == "Springer International"

    del_book = test_client.delete(f"/api/books/{b2_id}", headers=admin_headers)
    assert del_book.status_code == 204
    assert test_client.get(f"/api/books/{b2_id}").status_code == 404


def test_admin_register_protected_and_production_secret_guard(client):
    from backend.config.settings import Settings

    test_client, _ = client

    # First admin creation succeeds on an empty operators table
    admin_token = _register_admin(test_client)
    student_token, _ = _register_student(test_client)

    # Subsequent unauthenticated admin registration must be rejected
    unauth = test_client.post(
        "/api/auth/admin/register",
        json={
            "name": "Rogue Operator",
            "email": "rogue@university.edu",
            "password": "RoguePassword123!",
        },
    )
    assert unauth.status_code == 401

    # Student token must also be forbidden from creating admin accounts
    as_student = test_client.post(
        "/api/auth/admin/register",
        headers={"Authorization": f"Bearer {student_token}"},
        json={
            "name": "Escalated Student",
            "email": "esc@university.edu",
            "password": "RoguePassword123!",
        },
    )
    assert as_student.status_code == 403

    # Authenticated admin can register another operator
    as_admin = test_client.post(
        "/api/auth/admin/register",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Second Operator",
            "email": "second@university.edu",
            "password": "SecondPassword123!",
        },
    )
    assert as_admin.status_code == 201

    # Production settings guard rejects default fallback JWT secret
    prod_settings = Settings(_env_file=None, app_env="production")
    with pytest.raises(RuntimeError):
        prod_settings.validate_jwt_secret()
