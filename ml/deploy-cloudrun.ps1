<#
.SYNOPSIS
Deploy SmartLib AI ML Service to Google Cloud Run (asia-south1) with strict zero-budget resource caps.
Requires: Google Cloud SDK (`gcloud`), an active GCP project, billing approval, and `ML_API_KEY` secret.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,
    [string]$Region = "asia-south1",
    [string]$ServiceName = "smartlib-ml-service",
    [string]$Repository = "smartlib-ml",
    [string]$SecretName = "smartlib-ml-api-key"
)

$ErrorActionPreference = "Stop"

Write-Host "=== SmartLib AI ML -> Google Cloud Run ($Region) ==="
Write-Host "Target constraints: min-instances=0, max-instances=1, cpu=1, memory=2Gi, concurrency=1, request-based billing"

gcloud config set project $ProjectId
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$billingInfo = gcloud billing projects describe $ProjectId --format="value(billingEnabled)" 2>$null
if ($billingInfo -ne "True") {
    throw "Billing is not enabled on GCP project '$ProjectId'. Enable billing & set a budget alert in Google Cloud Console before deploying."
}

gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Create Artifact Registry Docker repository if absent
$repoExists = gcloud artifacts repositories describe $Repository --location=$Region --format="value(name)" 2>$null
if (-not $repoExists) {
    gcloud artifacts repositories create $Repository --repository-format=docker --location=$Region --description="SmartLib AI ML container images"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

# Verify secret exists before deploying
$secretExists = gcloud secrets describe $SecretName --format="value(name)" 2>$null
if (-not $secretExists) {
    throw "Secret '$SecretName' not found in Secret Manager. Create it first with your ML_API_KEY value (never hardcode secrets in scripts)."
}

$ImageUri = "$Region-docker.pkg.dev/$ProjectId/$Repository/${ServiceName}:latest"

Push-Location (Join-Path $PSScriptRoot ".")
try {
    gcloud builds submit . --tag $ImageUri
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

gcloud run deploy $ServiceName `
    --image=$ImageUri `
    --region=$Region `
    --platform=managed `
    --port=8080 `
    --cpu=1 `
    --memory=2Gi `
    --min-instances=0 `
    --max-instances=1 `
    --concurrency=1 `
    --timeout=120 `
    --cpu-throttling `
    --allow-unauthenticated `
    --set-env-vars="MAX_IMAGE_UPLOAD_MB=15,EASYOCR_MODEL_DIR=/app/models/easyocr" `
    --set-secrets="ML_API_KEY=${SecretName}:latest"

if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$ServiceUrl = gcloud run services describe $ServiceName --region=$Region --format="value(status.url)"
Write-Host ""
Write-Host "Deployed ML Service URL: $ServiceUrl"
Write-Host "Next: Set ML_URL=$ServiceUrl and matching ML_API_KEY in Vercel Project Environment Variables."
