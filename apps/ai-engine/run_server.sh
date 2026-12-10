#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

export HF_HOME="$(pwd)/.cache/huggingface"
export PIP_CACHE_DIR="$(pwd)/.cache/pip"

if [ ! -x ".venv/bin/python" ]; then
    python3 -m venv .venv
    .venv/bin/python -m pip install --upgrade pip
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab')"
fi

if [ ! -f ".env" ]; then
    cp .env.example .env
fi

exec .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --workers 1 --no-access-log
