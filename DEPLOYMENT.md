# SmartLib AI — Production Deployment Guide (Zero-Upgrade Architecture)

SmartLib AI deploys across three services designed for **Vercel Hobby (Free)** + **Supabase** + **Google Cloud Run (`asia-south1`)**:

1. **Frontend (`app`, React + Vite SPA)** → **Vercel Hobby** (`/` public SPA, `/admin/*`, `/student/*`)
2. **Backend (`backend`, FastAPI REST API)** → **Vercel Hobby** (`/api/*` & `/health` rewrites, `maxDuration: 120`) → **Supabase PostgreSQL** & external **ML Service** via `ML_URL`
3. **ML Service (`ml`, FastAPI + EasyOCR + PyTorch CPU + OpenCV + Scikit-learn)** → **Google Cloud Run (`asia-south1`, Docker)**

---

## 1. Architecture & Measured ML Resource Profile

```text
Browser ──► https://<your-app>.vercel.app
              ├── /api/(.*), /health ──► Vercel FastAPI (`backend/`) ──► Supabase PostgreSQL
              │                                    │
              │                                    └── HTTPS + X-ML-API-Key (`ML_URL`)
              │                                               ▼
              │                                    Google Cloud Run (`ml/`, 1 vCPU / 2 GiB)
              └── /(.*) (SPA fallback) ──► Vercel Vite Static (`dist/index.html`)
```

**Measured Local ML Process Memory (`ml/main.py` with CPU optimizations):**
- Startup idle (`/health`, `/status`): **`330.0 MB` RSS** (`366.1 MB` private)
- Cold-start EasyOCR inference (`1200x1600` cover): **`1429.7 MB` peak RSS** (`1164.5 MB` post-scan)
- Warm OCR scans (#2, #3): **`543.9 MB` steady RSS**, **`1515.0 MB` peak RSS** (fits inside **`2 GiB` / `2048 MB`** with `--concurrency=1`)

---

## 2. External ML Service on Google Cloud Run (`asia-south1`)

### Strict Zero-Budget Cloud Run Settings
- **Region**: `asia-south1` (Mumbai)
- **Compute**: `--cpu=1`, `--memory=2Gi`, `--concurrency=1`, `--timeout=120`
- **Scaling**: `--min-instances=0` (scale-to-zero), `--max-instances=1`, `--cpu-throttling` (request-based billing only)
- **Auth**: `--allow-unauthenticated` at Cloud Run edge, protected at FastAPI layer by `ML_API_KEY` (`X-ML-API-Key` header verified via `hmac.compare_digest`, stored in GCP Secret Manager `smartlib-ml-api-key`)

### Important Billing & Free-Tier Warnings
1. **Billing Account Required**: Google Cloud Run requires an active GCP Billing Account linked to your project.
2. **Artifact Registry 0.5 GB Free Cap**: Although Cloud Run request-based free tier covers **2M requests**, **180,000 vCPU-sec**, **360,000 GiB-sec**, and **1 GB egress/month** in `asia-south1`, **Artifact Registry gives only `0.5 GB` (`512 MB`) free storage/month**. A PyTorch CPU + EasyOCR + OpenCV Docker image is larger than `0.5 GB`, so storing images in Artifact Registry incurs small storage charges (~$0.10/GB/month beyond 0.5 GB) unless covered by free trial credits or deleted after deployment.
3. **Budget Alerts Are Not Hard Caps**: Always create a Google Cloud Billing Budget Alert (e.g., ₹100 / $1) in Billing → Budgets & Alerts, and note that **alerts notify you by email—they do not automatically stop billing**.
4. **Zero-Card Alternative**: Hugging Face Spaces (Docker, CPU Basic 16 GB RAM / 2 vCPU) requires no billing card for public Spaces and works with the same [ml/Dockerfile](./ml/Dockerfile) + `ML_API_KEY` + `PORT=7860`.

### Cloud Run Deployment Steps (Automated via Scripts)
1. Install Google Cloud CLI (`gcloud`), authenticate (`gcloud auth login`), and link your billing account.
2. Create the shared ML secret in GCP Secret Manager (example generating a random secret locally without printing/committing it):
   ```bash
   gcloud services enable secretmanager.googleapis.com --project=YOUR_GCP_PROJECT_ID
   printf '%s' 'YOUR_STRONG_RANDOM_ML_API_KEY' | gcloud secrets create smartlib-ml-api-key --data-file=- --project=YOUR_GCP_PROJECT_ID
   ```
3. Deploy using [ml/deploy-cloudrun.ps1](./ml/deploy-cloudrun.ps1) (Windows) or [ml/deploy-cloudrun.sh](./ml/deploy-cloudrun.sh) (Linux/macOS):
   ```powershell
   .\ml\deploy-cloudrun.ps1 -ProjectId YOUR_GCP_PROJECT_ID
   ```
   Or trigger via Cloud Build using [ml/cloudbuild.yaml](./ml/cloudbuild.yaml).
4. Copy the resulting Cloud Run HTTPS URL (`https://smartlib-ml-service-....a.run.app`) and test:
   ```bash
   curl https://<your-cloud-run-url>/health
   ```

---

## 3. Vercel Hobby Deployment (`app` + `backend`)

1. Sign in to Vercel (`npx vercel login`) or import `https://github.com/Somitsarkar2103/FULL-STACK-DEV` in the Vercel Dashboard with Root Directory `.`.
2. Verify **Fluid Compute** is enabled in Vercel Project Settings (allows `maxDuration: 120` on Hobby).
3. Configure these Environment Variables in Vercel (see [.env.example](./.env.example)):
   - `APP_ENV=production`
   - `DATABASE_URL=<supabase-pooler-uri>?sslmode=require`
   - `SUPABASE_URL=https://<project-ref>.supabase.co`
   - `SUPABASE_ANON_KEY=<supabase-anon-key>`
   - `JWT_SECRET_KEY=<random-secret-at-least-32-chars>`
   - `JWT_ALGORITHM=HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES=720`
   - `DEFAULT_ADMIN_EMAIL=<your-admin-email>`
   - `DEFAULT_ADMIN_PASSWORD=<strong-admin-password>`
   - `ML_URL=<https://your-cloud-run-ml-url>`
   - `ML_API_KEY=<same-secret-stored-in-smartlib-ml-api-key>`
   - **Leave `VITE_API_BASE_URL` unset** so frontend requests use same-origin `/api/*` rewrites.
4. Deploy and verify:
   - `GET https://<your-app>.vercel.app/api/health` → `database_connected: true` and `ml_service.reachable: true`
   - `GET https://<your-app>.vercel.app/api/scanning/status` → `ml_pipeline_ready: true`
   - Refresh `/admin`, `/student/dashboard`, `/explore`, `/register`, `/login` directly to confirm SPA routing works.
