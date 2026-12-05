# SmartLib AI — Development Progress & Architecture Plan

## Priority Status Overview

- [x] **Priority 0**: Existing Project Inspection, Audit & Development Plan
- [x] **Priority 1**: FastAPI Backend & Supabase PostgreSQL Database (`backend/`)
  - Implemented `backend/main.py`, `config/` (`database.py`, `settings.py`), `sql/schema.sql`, `models.py`, `schemas/`, `services/`, `routes/` (`authentication.py`, `books.py`, `categories.py`, `availability.py`, `scanning.py`), and `utils/security.py`.
  - Installed dependencies in `backend/.venv` and verified all endpoints + RBAC + availability logic via `pytest` (`backend/tests/test_api.py`, 2 passed using SQLite in-memory test session override; live Supabase PostgreSQL requires setting `DATABASE_URL` in `backend/.env` and applying `backend/sql/schema.sql`).
- [x] **Priority 2 / Stage A**: Real AI/ML Pipeline (`ml/` + `/api/scanning/*` integration)
  - Created `ml/` (`preprocessing.py`, `text_detection.py`, `ocr.py`, `metadata_extraction.py`, `book_identification.py`, `classification.py`, `pipeline.py`, `train_model.py`, `evaluate_model.py`, `datasets/academic_books_train.csv`).
  - Installed `opencv-python-headless`, `easyocr`, `torch`, `torchvision`, `scikit-learn`, `numpy`, `pillow`, `joblib` in `backend/.venv`.
  - Trained and evaluated Scikit-learn TF-IDF + LogisticRegression classifier (`200` samples across 10 categories; 5-fold CV accuracy `0.7950`, 20% holdout accuracy `0.8250`, macro F1 `0.7934`), saved to `ml/models/subject_classifier.joblib`.
  - Integrated real pipeline into `backend/routes/scanning.py` (`/api/scanning/status`, `/api/scanning/process`, `/api/scanning/correction`) and `backend/schemas/scanning.py`.
  - Verified with `pytest backend/tests` (**7 passed**) including real cover PNG upload through OpenCV + EasyOCR + Open Library ISBN enrichment + Scikit-learn classification, blank image honest `no_text_detected`, invalid file `400`, and operator correction logging. Zero existing frontend files were modified.
- [x] **Priority 2 / Stage B**: Admin Frontend Integration (`src/` → FastAPI `/api/scanning/process`)
  - Created `src/services/api.ts` (`multipart/form-data` upload to `POST /api/scanning/process`, `POST /api/auth/admin/login`, post-identification `GET /api/books/search`, and `POST /api/scanning/correction`).
  - Added `src/vite-env.d.ts` and extended `src/types/library.ts` (`ExistingCatalogMatch`, `ExtractedBookCandidate` real pipeline fields).
  - Updated `src/components/ScanBookScreen.tsx` to convert captured `<video>` frames via `canvas.toBlob` into a `File` object and removed mock cover preset fallbacks.
  - Updated `src/components/AiProcessingScreen.tsx`, `src/components/BookVerificationScreen.tsx`, `src/components/LoginScreen.tsx`, and `src/App.tsx` to process real backend EasyOCR, Google Books/Open Library, and Scikit-learn responses without fabricated metadata, performing catalog availability checks strictly after identification.
  - Verified TypeScript & Vite production build (`npm run build`: 0 errors). Backend (`backend/`) and ML (`ml/`) files were kept untouched.
- [x] **Stage 7A — Student Application Frontend (`src/student/`)**:
  - Installed `react-router-dom` and routed `/` + `/explore` + `/books/:bookId` + `/login` + `/register` + `/student/*` to `<StudentApp />` while preserving the existing Admin dashboard untouched at `/admin/*` (`src/main.tsx`).
  - Added `src/student/` (`types/student.ts`, `services/studentApi.ts`, `context/StudentAuthContext.tsx`, `StudentApp.tsx`) with isolated student token storage (`smartlib_student_token`), `role === 'student'` validation via `/api/auth/me`, and zero shelf-location fields.
  - Created reusable UI components (`PublicNavbar.tsx`, `StudentSidebarLayout.tsx`, `BookCard.tsx`, `BookCoverImage.tsx`, `AvailabilityBadge.tsx`, `ProtectedStudentRoute.tsx`) and 10 public & protected student pages (`LandingPage.tsx`, `ExploreBooksPage.tsx`, `BookDetailsPage.tsx`, `StudentRegisterPage.tsx`, `StudentLoginPage.tsx`, `StudentDashboardPage.tsx`, `MyBooksPage.tsx`, `ReservationsPage.tsx`, `NotificationsPage.tsx`, `StudentProfilePage.tsx`).
  - Documented pending Stage 7B backend endpoints (`GET /api/transactions/my`, `/api/reservations/*`, `/api/notifications/*`, `PATCH /api/student/profile`) using honest empty states with zero dummy records.
  - Verified TypeScript & Vite build (`npm run build`: `0` errors), live student auth/RBAC/catalog/availability verification against FastAPI (`127.0.0.1:8000`) + Supabase + Vite (`localhost:5174`), and backend `pytest backend/tests` (`9 passed`).
- [ ] **Stage 7B — Student Application Backend Extensions**: Student loan history (`GET /api/transactions/my`), reservations, notifications, and profile update endpoints.
- [ ] **Priority 4**: End-to-End Testing & Admin Frontend Integration Proposal (Awaiting Approval)
- [ ] **Priority 5**: Deployment Configuration (Vercel, Python Host, Supabase PostgreSQL)

---

## Priority 0 — Existing Project Audit

### 1. Existing Directory & File Inventory
- Root config & build files:
  - `index.html` — Loads Google Fonts (`Inter` and `Plus Jakarta Sans`) and mounts `#root`.
  - `package.json` — React `18.3.1`, React DOM `18.3.1`, `lucide-react` `0.468.0`, Vite `6.0.3`, TypeScript `5.6.3`, Tailwind CSS `4.0.0` (`@tailwindcss/vite`).
  - `vite.config.ts` — Configures `@vitejs/plugin-react` and `@tailwindcss/vite`.
  - `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` — Strict TypeScript configuration (`noUnusedLocals`, `noUnusedParameters`).
  - `dist/` — Verified production build output already generated from `npm run build`.
- Source directory (`src/`):
  - `src/main.tsx` — React root mount.
  - `src/index.css` — Tailwind v4 theme variables (`--font-sans`, `--font-display`, `--color-navy-*`) and `@keyframes scanBeam`.
  - `src/App.tsx` — Central in-memory state store (`books`, `categories`, `history`, `settings`, `activeCandidate`, `isAuthenticated`, `activeScreen`) and toast notification manager.
  - `src/types/library.ts` — Core TypeScript interfaces (`ScreenId`, `CopyStatus`, `BookCopy`, `Book`, `CategoryItem`, `ExtractedBookCandidate`, `ProcessingRecord`, `SystemSettings`).
  - `src/utils/coverGenerator.ts` — `createAcademicCoverSvg` helper producing inline SVG data URLs for textbook covers.
  - `src/data/mockData.ts` — Initial sample catalog, categories, processing logs, scan presets, and fallback uploaded-image candidate builder.
- Components (`src/components/`):
  - `LoginScreen.tsx` — Operator email/password login, forgot password modal, SmartLib AI branding, custom SVG vector illustration.
  - `SidebarLayout.tsx` — Persistent navy/indigo sidebar (`Dashboard`, `Scan Book`, `Book Collection`, `Categories`, `Availability Management`, `Processing History`, `Settings`), mobile drawer, top header bar, `Scan New Book` shortcut.
  - `DashboardScreen.tsx` — Live computed stats (`Total Books`, `Total Copies`, `Available Copies`, `Unavailable Copies`), category distribution bar chart, recently scanned books, recently added books.
  - `ScanBookScreen.tsx` — Camera viewfinder (`getUserMedia` + optical guide simulator), drag-and-drop / file upload, cover preview, scanning instructions, sample cover presets.
  - `AiProcessingScreen.tsx` — 6-stage visual processing pipeline UI (`Image preprocessing`, `Text region detection`, `OCR text extraction`, `Book information identification`, `Subject classification`, `Database storage`) with timed progression over `ExtractedBookCandidate`.
  - `BookVerificationScreen.tsx` — Cover preview, confidence score breakdown, editable bibliographic metadata (`Title`, `Author`, `Publisher`, `ISBN`, copies, `Predicted Academic Subject`, `Predicted Category`), edit-detection badge, and save action.
  - `BookCollectionScreen.tsx` — Searchable/filterable paginated table with edit modal and delete confirmation.
  - `AvailabilityManagementScreen.tsx` — Book-level summary and individual copy-level `Available` / `Issued` toggles plus `Add Copy`.
  - `CategoryManagementScreen.tsx` — CRUD cards and modals for academic categories with live title/copy counts.
  - `ProcessingHistoryScreen.tsx` — Searchable audit log of OCR scans, confidence scores, and verification statuses.
  - `SettingsScreen.tsx` — Operator profile, OCR model/threshold configuration, and catalog reset action.

### 2. Mock Data & Sample Datasets Identified
Located exclusively in `src/data/mockData.ts`:
- `INITIAL_CATEGORIES`: 8 academic categories (`Computer Science`, `Mathematics`, `Physics`, `Chemistry`, `Electronics`, `Mechanical Engineering`, `Civil Engineering`, `Data Science & AI`).
- `INITIAL_BOOKS`: 12 academic textbook titles with generated `BookCopy[]` arrays.
- `INITIAL_PROCESSING_HISTORY`: 4 historical scan log records.
- `SAMPLE_SCAN_PRESETS`: 4 pre-configured textbook scan payloads for demo testing.
- `DEFAULT_SETTINGS`: Default operator and AI threshold settings.
- `buildExtractedCandidateFromUploadedImage`: Filename-keyword heuristic used as a frontend placeholder when uploading an image without a backend OCR service.

### 3. Existing Backend / Database Integration Check
- **None present.** No backend folder, FastAPI/Python server, Supabase SDK, Axios/fetch API calls, or environment variable files (`.env`) exist.
- All CRUD operations currently mutate local React state in `src/App.tsx`.
- **Constraint Compliance Check**: Zero shelf location, aisle, rack, or location-tracking fields exist anywhere in the current codebase.

### 4. Reusable Design Patterns & Data Contracts
- **Design Language**: White (`#FFFFFF`) and light-slate (`#F8FAFC`) surfaces; navy (`#091124`, `#0F1B3D`, `#1E3A8A`) and indigo (`#4F46E5`) primary accents; `rounded-2xl` cards; `Plus Jakarta Sans` headings + `Inter` body.
- **API Alignment**: Interfaces in `src/types/library.ts` (`Book`, `BookCopy`, `CategoryItem`, `ExtractedBookCandidate`, `ProcessingRecord`) map cleanly to the planned PostgreSQL schema and FastAPI Pydantic models.

---

## Proposed New File Structure (Zero Changes to Existing Files)

```text
FULL-STACK-DEV/
├── (existing admin frontend files preserved untouched)
├── DEVELOPMENT_PROGRESS.md
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/
│   │   ├── __init__.py
│   │   ├── database.py
│   │   └── settings.py
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── book.py
│   │   ├── category.py
│   │   ├── availability.py
│   │   ├── auth.py
│   │   └── scanning.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── book_service.py
│   │   ├── category_service.py
│   │   ├── availability_service.py
│   │   └── auth_service.py
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── books.py
│   │   ├── categories.py
│   │   ├── availability.py
│   │   ├── authentication.py
│   │   └── scanning.py
│   ├── utils/
│   │   ├── __init__.py
│   │   └── security.py
│   └── sql/
│       └── schema.sql
├── ml/
│   ├── __init__.py
│   ├── requirements.txt
│   ├── preprocessing.py
│   ├── text_detection.py
│   ├── ocr.py
│   ├── metadata_extraction.py
│   ├── book_identification.py
│   ├── classification.py
│   ├── pipeline.py
│   ├── train_model.py
│   ├── evaluate_model.py
│   ├── datasets/
│   │   ├── academic_books_train.csv
│   │   └── operator_corrections.jsonl
│   └── models/
│       └── .gitkeep
└── student-frontend/
    ├── package.json
    ├── index.html
    ├── vite.config.ts
    ├── .env.example
    └── src/
        ├── main.tsx / App.jsx
        ├── index.css
        ├── services/
        │   └── api.js
        ├── hooks/
        │   └── useAuth.js
        ├── components/
        │   ├── Navbar.jsx
        │   ├── BookCard.jsx
        │   ├── AvailabilityBadge.jsx
        │   └── ProtectedRoute.jsx
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── SearchBooks.jsx
            ├── BookDetails.jsx
            ├── Categories.jsx
            └── AvailableBooks.jsx
```

---

## Phased Development Plan

1. **Priority 1 — Backend & Database (`backend/`)**
   - Define Supabase PostgreSQL schema (`Books`, `Book_Copies`, `Categories`, `Students`, `Transactions`) without shelf/location fields.
   - Implement FastAPI app, database pool/client, JWT/password auth, and REST APIs for books, categories, copy availability, dashboard statistics, and student lookup/search.
   - Verify database connectivity and every API endpoint independently.
2. **Priority 2 — AI & Machine Learning (`ml/`)**
   - Build real OpenCV preprocessing, text region detection, EasyOCR extraction, NLP metadata parsing, Google Books + Open Library ISBN/title-author lookup, and Scikit-learn TF-IDF + Logistic Regression/LinearSVC classifier (including training, evaluation, operator correction logging, and explicit untrained-model guard).
   - Wire into FastAPI `/api/scanning/*` endpoints and test on real cover images.
3. **Priority 3 — Student Application (`student-frontend/`)**
   - Scaffold independent React + Vite + Tailwind + React Router + Axios student portal with read-only access (login, register, dashboard, multi-field search, category browsing, book details, available-only filter, copy counts).
   - Connect to verified backend endpoints.
4. **Priority 4 — Integration & Testing**
   - Run full 10-point verification checklist across DB, APIs, ML pipeline, and Student UI.
   - Create a Git branch/backup and present an explicit file-by-file modification proposal for the existing Admin frontend, waiting for user approval before editing any existing file.
5. **Priority 5 — Deployment**
   - Add Vercel configs, Python hosting specs (`Procfile` / `Dockerfile` / `render.yaml`), CORS, and `.env.example` templates without committing secrets.
