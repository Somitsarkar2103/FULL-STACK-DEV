"""Post-OCR fuzzy and ISBN-based book matching against Supabase PostgreSQL records."""

from difflib import SequenceMatcher
import re
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session, joinedload

from backend.models import Book
from backend.services.book_service import compute_book_availability_status


EDITION_NOISE_RE = re.compile(
    r"\b(\d+(st|nd|rd|th)?\s+edition|first|second|third|fourth|fifth|edition|international|revised)\b",
    re.IGNORECASE,
)

STOPWORDS = {
    "a", "an", "and", "the", "of", "in", "to", "for", "with", "on", "by", "from",
    "introduction", "principles", "fundamentals", "basics", "modern", "applied",
}


def _normalize_text(value: str) -> str:
    cleaned = EDITION_NOISE_RE.sub(" ", value or "")
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned.lower())
    return " ".join(cleaned.split())


def _normalize_isbn(value: Optional[str]) -> str:
    if not value:
        return ""
    return re.sub(r"[^0-9Xx]", "", value).upper()


def _extract_isbns_from_ocr(raw_ocr_lines: List[str], primary_isbn: Optional[str]) -> List[str]:
    found: List[str] = []
    seen = set()
    p = _normalize_isbn(primary_isbn)
    if p:
        seen.add(p)
        found.append(p)

    isbn_re = re.compile(r"(?:97[89][-\s]?)?(?:\d[-\s]?){9,12}[\dXx]")
    for line in raw_ocr_lines:
        for m in isbn_re.finditer(line):
            cleaned = _normalize_isbn(m.group(0))
            if len(cleaned) in (10, 13) and cleaned not in seen:
                seen.add(cleaned)
                found.append(cleaned)
    return found


def _token_jaccard(a: str, b: str) -> float:
    tokens_a = set(a.split())
    tokens_b = set(b.split())
    if not tokens_a or not tokens_b:
        return 0.0
    return len(tokens_a & tokens_b) / float(len(tokens_a | tokens_b))


def _fuzzy_similarity(a: str, b: str) -> float:
    norm_a = _normalize_text(a)
    norm_b = _normalize_text(b)
    if not norm_a or not norm_b:
        return 0.0
    seq_ratio = SequenceMatcher(None, norm_a, norm_b).ratio()
    jaccard = _token_jaccard(norm_a, norm_b)
    return round(0.6 * seq_ratio + 0.4 * jaccard, 4)


def _partial_title_score(partial_ocr: str, db_title: str) -> float:
    """
    Score partially visible titles (e.g., cropped/occluded cover) by checking
    distinctive keyword overlap and prefix alignment without matching generic stopwords.
    """
    norm_ocr = _normalize_text(partial_ocr)
    norm_db = _normalize_text(db_title)
    if not norm_ocr or not norm_db:
        return 0.0

    ocr_tokens = [t for t in norm_ocr.split() if len(t) >= 3]
    db_tokens = [t for t in norm_db.split() if len(t) >= 3]
    if not ocr_tokens or not db_tokens:
        return 0.0

    distinctive_db = [t for t in db_tokens if t not in STOPWORDS]
    distinctive_ocr = [t for t in ocr_tokens if t not in STOPWORDS]

    matched_distinctive = sum(
        1
        for dt in distinctive_db
        if any(
            ot == dt
            or (len(ot) >= 5 and dt.startswith(ot))
            or (len(ot) >= 5 and SequenceMatcher(None, ot, dt).ratio() >= 0.82)
            for ot in distinctive_ocr
        )
    )

    if matched_distinctive == 0:
        return 0.0

    distinctive_ratio = matched_distinctive / float(max(1, len(distinctive_db)))
    # Require either >=2 distinctive tokens or 1 long (>=7 char) distinctive token
    has_strong_signal = matched_distinctive >= 2 or any(
        len(t) >= 7
        and any(ot == t or (len(ot) >= 5 and t.startswith(ot)) for ot in distinctive_ocr)
        for t in distinctive_db
    )
    if not has_strong_signal:
        return 0.0

    return round(min(0.84, 0.45 + 0.39 * distinctive_ratio), 4)


def _serialize_match(book: Book, match_score: float, matched_by: str) -> Dict[str, Any]:
    total_copies = len(book.copies)
    available_copies = sum(1 for c in book.copies if c.status == "Available")
    issued_copies = total_copies - available_copies
    return {
        "book_id": str(book.id),
        "title": book.title,
        "author": book.author,
        "publisher": book.publisher,
        "isbn": book.isbn,
        "category_name": book.category.category_name if book.category else None,
        "cover_image_url": book.cover_image_url,
        "total_copies": total_copies,
        "available_copies": available_copies,
        "issued_copies": issued_copies,
        "status": compute_book_availability_status(available_copies),
        "match_score": round(match_score, 4),
        "matched_by": matched_by,
    }


def match_ocr_book_in_database(
    db: Optional[Session],
    *,
    extracted_title: str,
    extracted_author: str = "",
    extracted_isbn: Optional[str] = None,
    raw_ocr_lines: Optional[List[str]] = None,
    min_confidence_threshold: float = 0.62,
) -> Dict[str, Any]:
    """
    Strictly AFTER OCR & text extraction:
      1. Compare normalized ISBN(s) (strongest identifier).
      2. Compare normalized title & author using fuzzy + partial-title matching.
      3. Reject weak matches (< min_confidence_threshold) rather than returning unrelated books.
      4. Surface multiple candidates when multiple books appear in one image or titles are ambiguous.
      5. Compute actual available_copies, issued_copies, and Available/Unavailable status.
    """
    if db is None:
        return {
            "database_checked": False,
            "match_status": "database_unavailable",
            "matched_book": None,
            "candidate_matches": [],
            "message": "Database connection is not configured; skipping catalog availability lookup.",
        }

    ocr_lines = raw_ocr_lines or []
    isbns_in_image = _extract_isbns_from_ocr(ocr_lines, extracted_isbn)
    joined_ocr = " ".join(ocr_lines)
    effective_title = extracted_title.strip() or joined_ocr.strip()

    if not isbns_in_image and not effective_title:
        return {
            "database_checked": True,
            "match_status": "not_found",
            "matched_book": None,
            "candidate_matches": [],
            "message": "No recognizable ISBN or title extracted from image to match in database.",
        }

    books = (
        db.query(Book)
        .options(joinedload(Book.category), joinedload(Book.copies))
        .all()
    )

    if not books:
        return {
            "database_checked": True,
            "match_status": "not_found",
            "matched_book": None,
            "candidate_matches": [],
            "message": "No books are registered in the library database yet.",
        }

    # 1. Exact ISBN matching across all ISBNs visible in image
    isbn_matches: List[Dict[str, Any]] = []
    matched_book_ids = set()
    if isbns_in_image:
        for book in books:
            if _normalize_isbn(book.isbn) in isbns_in_image:
                title_sim = (
                    _fuzzy_similarity(effective_title, book.title)
                    if effective_title
                    else 1.0
                )
                score = max(0.96, round(0.85 + 0.15 * title_sim, 4))
                isbn_matches.append(_serialize_match(book, score, "isbn_exact"))
                matched_book_ids.add(book.id)

    # 2. Fuzzy Title + Author + Partial-title matching across remaining books
    fuzzy_matches: List[Dict[str, Any]] = []
    for book in books:
        if book.id in matched_book_ids:
            continue

        title_sim = _fuzzy_similarity(effective_title, book.title)
        partial_sim = _partial_title_score(effective_title, book.title)

        if joined_ocr:
            ocr_title_sim = _fuzzy_similarity(joined_ocr, book.title)
            db_tokens = set(_normalize_text(book.title).split())
            ocr_tokens = set(_normalize_text(joined_ocr).split())
            containment = (
                len(db_tokens & ocr_tokens) / float(len(db_tokens))
                if db_tokens
                else 0.0
            )
            ocr_partial = _partial_title_score(joined_ocr, book.title)
            title_sim = max(
                title_sim,
                ocr_title_sim,
                partial_sim,
                ocr_partial,
                round(0.88 * containment, 4),
            )
        else:
            title_sim = max(title_sim, partial_sim)

        author_sim = (
            _fuzzy_similarity(extracted_author, book.author)
            if extracted_author.strip() and book.author.strip()
            else 0.0
        )

        if extracted_author.strip() and book.author.strip():
            combined = 0.78 * title_sim + 0.22 * author_sim
            # Preserve strong title containment/partial match even if author came from another book
            combined = max(combined, round(0.92 * title_sim, 4))
        else:
            combined = title_sim

        if combined >= min_confidence_threshold:
            fuzzy_matches.append(
                _serialize_match(book, combined, "fuzzy_title_author")
            )

    # If multiple distinct books matched by ISBN or strong title containment (e.g. 2 books in 1 image)
    strong_fuzzy = [m for m in fuzzy_matches if m["match_score"] >= 0.76]
    if len(isbn_matches) >= 2 or (len(isbn_matches) == 1 and len(strong_fuzzy) >= 1):
        combined_multi = sorted(
            isbn_matches + strong_fuzzy,
            key=lambda item: item["match_score"],
            reverse=True,
        )[:5]
        return {
            "database_checked": True,
            "match_status": "multiple_matches",
            "matched_book": None,
            "candidate_matches": combined_multi,
            "message": (
                f"Detected {len(combined_multi)} matching books in the captured image. "
                "Please select the book you want to inspect or confirm."
            ),
        }

    if len(isbn_matches) == 1:
        match_obj = isbn_matches[0]
        return {
            "database_checked": True,
            "match_status": "matched",
            "matched_book": match_obj,
            "candidate_matches": [match_obj],
            "message": "Exact ISBN match found in library database.",
        }

    scored_candidates = sorted(
        fuzzy_matches, key=lambda item: item["match_score"], reverse=True
    )

    if not scored_candidates:
        return {
            "database_checked": True,
            "match_status": "not_found",
            "matched_book": None,
            "candidate_matches": [],
            "message": "Recognized book was not found in the library database.",
        }

    top = scored_candidates[0]
    if len(scored_candidates) == 1 and top["match_score"] >= 0.74:
        return {
            "database_checked": True,
            "match_status": "matched",
            "matched_book": top,
            "candidate_matches": [top],
            "message": f"Matched '{top['title']}' in library database ({int(top['match_score'] * 100)}% match).",
        }

    if (
        len(scored_candidates) >= 2
        and (top["match_score"] - scored_candidates[1]["match_score"]) >= 0.15
        and top["match_score"] >= 0.80
    ):
        return {
            "database_checked": True,
            "match_status": "matched",
            "matched_book": top,
            "candidate_matches": scored_candidates[:5],
            "message": f"Matched '{top['title']}' in library database ({int(top['match_score'] * 100)}% match).",
        }

    return {
        "database_checked": True,
        "match_status": "multiple_matches",
        "matched_book": None,
        "candidate_matches": scored_candidates[:5],
        "message": (
            f"Found {len(scored_candidates[:5])} possible database match(es). "
            "Please confirm the correct book manually."
        ),
    }
