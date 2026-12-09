# SmartLib AI — Production Deployment Guide

SmartLib AI deploys as three decoupled components designed to stay compatible with the **Vercel Hobby (Free)** plan while running full PyTorch + EasyOCR + OpenCV inference cleanly:

1. **Frontend (`app`, React + Vite SPA)** → **Vercel Hobby** (`/` public SPA, `/admin/*`, `/student/*`)
2. **Backend (`backend`, FastAPI REST API)** → **Vercel Hobby** (`/api/*` & `/health` rewrites) → connects to **Supabase PostgreSQL** & external **ML Service** via `ML_URL`
3. **ML Service (`ml`, FastAPI + EasyOCR + PyTorch CPU + OpenCV + Scikit-learn)** → **External Docker Host** (requires ~1.5–2 GB RAM; exceeds Vercel Hobby's 250 MB serverless bundle limit)

---

## 1. Architecture & Routing Overview

```text
Browser ──► https://<your-app>.vercel.app
              ├── /api/(.*), /health ──► Vercel FastAPI (`backend/`) ──► Supabase PostgreSQL
              │                                    │
              │                                    └── HTTP + X-ML-API-Key (`ML_URL`)
              │                                               ▼
              │                                    External Docker ML (`ml/`)
              └── /(.*) (SPA fallback) ──► Vercel Vite Static (`dist/index.html`)
```

---

## 2. Step 1 — Deploy the External ML Service (`ml/`)

Because PyTorch + OpenCV + EasyOCR + SciPy + Scikit-learn unpack to **~856 MB** plus **~94 MB** of EasyOCR weights, **512 MB free tiers (Render Free, Railway Trial)** will fail with Out-of-Memory errors. Choose one of the Docker options below:

| Platform | RAM / CPU | Estimated Cost | Notes |
| --- | --- | --- | --- |
| **Hugging Face Spaces (Docker)** *(Recommended Free)* | **16 GB RAM / 2 vCPU** (CPU Basic) | **$0/mo** (public) | Create a Docker Space (`sdk: docker`, `app_port: 7860`). Protect `/status`, `/process`, `/correction` with `ML_API_KEY`. |
| **Google Cloud Run** | **2 GiB RAM / 1 vCPU** | Monthly free tier, pay-per-request | Set `--memory 2Gi --timeout 120 --port 8080`. Scales to zero with low traffic. |
| **Render Standard (`1c-2g`)** | **2 GB RAM / 1 vCPU** | **$25/mo** | Always-on Docker Web Service from `ml/Dockerfile`. |
| **Railway** | **2 GB RAM+** | **~$15–$25/mo** | Always-on Docker service (`$5` Hobby credit covers light usage, 2 GB 24/7 exceeds free credit). |

### ML Host Configuration
- Build context / Root directory: `ml/`
- Dockerfile: `ml/Dockerfile` (installs CPU-only PyTorch wheels and pre-bakes EasyOCR weights at build time)
- Environment variables on the ML host (see [ml/.env.example](./ml/.env.example)):
  - `ML_API_KEY=<strong-random-shared-secret>`
  - `PORT=7860` (for Hugging Face Spaces; Cloud Run/Render inject `PORT` automatically)
  - `MAX_IMAGE_UPLOAD_MB=15`
- Verify after deployment: `GET https://<your-ml-host>/health` returns `{"status":"ok","service":"ml","ml_pipeline_ready":true}`.

---

## 3. Step 2 — Verify Supabase Database

1. Confirm your PostgreSQL schema (`backend/sql/schema.sql`) is applied to your Supabase project (`categories`, `books`, `book_copies`, `students`, `transactions`, `operators`).
2. Copy your **Session or Transaction Pooler** connection string from Supabase (IPv4-compatible for Vercel Serverless Functions) with `?sslmode=require`.

---

## 4. Step 3 — Deploy Frontend + Backend to Vercel (Hobby Plan)

1. Import `https://github.com/Somitsarkar2103/FULL-STACK-DEV` in Vercel (keep Root Directory as `.` so `vercel.json` orchestrates both `app` and `backend`).
2. Ensure **Fluid Compute** is enabled on your Vercel project (allows `maxDuration: 60` on Hobby).
3. Configure these **Environment Variables** in Vercel (`Project -> Settings -> Environment Variables`, see [.env.example](./.env.example)):
   - `APP_ENV=production`
   - `DATABASE_URL=<supabase-pooler-uri>`
   - `SUPABASE_URL=https://<ref>.supabase.co`
   - `SUPABASE_ANON_KEY=<supabase-anon-key>`
   - `JWT_SECRET_KEY=<random-secret-at-least-32-chars>`
   - `JWT_ALGORITHM=HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES=720`
   - `DEFAULT_ADMIN_EMAIL=<your-admin-email>`
   - `DEFAULT_ADMIN_PASSWORD=<strong-admin-password>`
   - `ML_URL=https://<your-deployed-ml-service>`
   - `ML_API_KEY=<same-shared-secret-configured-on-ml-host>`
   - **Leave `VITE_API_BASE_URL` unset** so the Vite app uses same-origin `/api/*` rewrites.
4. Deploy and verify:
   - `GET https://<your-app>.vercel.app/health` → `database_connected: true` & `ml_service.reachable: true`
   - `GET https://<your-app>.vercel.app/api/scanning/status` → `ml_pipeline_ready: true`
   - Direct refresh on `/admin`, `/student/dashboard`, `/explore`, `/register`, `/login` loads cleanly without 404s.

---

## 5. Production Notes & Limits

- **4.5 MB Vercel Payload Limit**: Vercel Serverless Functions reject request bodies > `4.5 MB` with `413`. The frontend scanner (`src/components/ScanBookScreen.tsx`) automatically compresses uploads > `3.5 MB` cleanly to stay below `4.5 MB`.
- **Android Wi-Fi IP Camera**: Private LAN URLs (`192.168.x.x`) can only be fetched when `backend` runs on the same local Wi-Fi network; in cloud Vercel production, use your browser's device camera (`MediaDevices API`) or `Upload Cover`.
- **Operator Corrections File**: On container platforms without persistent disk volumes, runtime `operator_corrections.jsonl` entries are ephemeral unless backed by persistent storage or retrained offline.
