#!/usr/bin/env bash
set -euo pipefail

# Deploy SmartLib AI ML Service to Google Cloud Run (asia-south1) with strict resource caps:
#   min-instances=0, max-instances=1, cpu=1, memory=2Gi, concurrency=1, request-based billing.

if [ $# -lt 1 ]; then
  echo "Usage: $0 <GCP_PROJECT_ID> [REGION=asia-south1] [SERVICE_NAME=smartlib-ml-service]"
  exit 1
fi

PROJECT_ID="$1"
REGION="${2:-asia-south1}"
SERVICE_NAME="${3:-smartlib-ml-service}"
REPOSITORY="smartlib-ml"
SECRET_NAME="smartlib-ml-api-key"

gcloud config set project "${PROJECT_ID}"

BILLING_ENABLED="$(gcloud billing projects describe "${PROJECT_ID}" --format='value(billingEnabled)' 2>/dev/null || true)"
if [ "${BILLING_ENABLED}" != "True" ]; then
  echo "ERROR: Billing is not enabled on project '${PROJECT_ID}'. Link a billing account & configure a budget alert first."
  exit 1
fi

gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com

if ! gcloud artifacts repositories describe "${REPOSITORY}" --location="${REGION}" >/dev/null 2>&1; then
  gcloud artifacts repositories create "${REPOSITORY}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="SmartLib AI ML container images"
fi

if ! gcloud secrets describe "${SECRET_NAME}" >/dev/null 2>&1; then
  echo "ERROR: Secret '${SECRET_NAME}' does not exist in Secret Manager. Create it first."
  exit 1
fi

IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/${SERVICE_NAME}:latest"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
gcloud builds submit "${SCRIPT_DIR}" --tag "${IMAGE_URI}"

gcloud run deploy "${SERVICE_NAME}" \
  --image="${IMAGE_URI}" \
  --region="${REGION}" \
  --platform=managed \
  --port=8080 \
  --cpu=1 \
  --memory=2Gi \
  --min-instances=0 \
  --max-instances=1 \
  --concurrency=1 \
  --timeout=120 \
  --cpu-throttling \
  --allow-unauthenticated \
  --set-env-vars="MAX_IMAGE_UPLOAD_MB=15,EASYOCR_MODEL_DIR=/app/models/easyocr" \
  --set-secrets="ML_API_KEY=${SECRET_NAME}:latest"

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --format='value(status.url)')"
echo ""
echo "Deployed ML Service URL: ${SERVICE_URL}"
echo "Next: Configure ML_URL=${SERVICE_URL} and matching ML_API_KEY in Vercel Environment Variables."
