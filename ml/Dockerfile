FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    EASYOCR_MODEL_DIR=/app/models/easyocr \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2 \
    PORT=8000

WORKDIR /app

# Minimal OS libraries required by OpenCV headless and PyTorch/EasyOCR
RUN apt-get update \
    && apt-get install -y --no-install-recommends libglib2.0-0 libgl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-only PyTorch wheels first so CUDA libraries (~2+ GB) are excluded
RUN pip install --upgrade pip \
    && pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision

COPY requirements.txt ./requirements.txt
RUN pip install -r requirements.txt

COPY . .

# Pre-download EasyOCR weights at build time so cold starts do not pull ~94 MB online
RUN mkdir -p /app/models/easyocr /app/datasets \
    && python -c "import easyocr; easyocr.Reader(['en'], gpu=False, verbose=False, model_storage_directory='/app/models/easyocr', user_network_directory='/app/models/easyocr')"

# Run as non-root user while preserving write permissions to /app/models & /app/datasets
RUN useradd -m -u 1000 mluser \
    && chown -R mluser:mluser /app
USER mluser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=5)"

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --timeout-keep-alive 75"]
