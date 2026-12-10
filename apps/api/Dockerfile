FROM golang:1.24-alpine AS go-builder

WORKDIR /build
COPY apps/api/go.mod ./
COPY apps/api/main.go ./
COPY apps/api/internal ./internal

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o /tapis-backend .

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TOKENIZERS_PARALLELISM=false \
    OMP_NUM_THREADS=2 \
    AI_ENGINE_DIR=/app/ai-engine \
    PYTHON_BIN=/usr/local/bin/python \
    MODELS_DIR=/app/ai-engine/models

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libzbar0 \
    libgl1 \
    libglib2.0-0 \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY apps/ai-engine/requirements.txt ./ai-engine/requirements.txt
RUN pip install --upgrade pip && pip install -r ./ai-engine/requirements.txt
RUN python -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab')"

COPY apps/ai-engine/app ./ai-engine/app
COPY apps/ai-engine/worker.py ./ai-engine/worker.py
COPY apps/ai-engine/models ./ai-engine/models
COPY --from=go-builder /tapis-backend /app/tapis-backend

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://localhost:8001/health || exit 1

CMD ["/app/tapis-backend"]
