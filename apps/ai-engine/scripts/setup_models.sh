#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

export HF_HOME="$(pwd)/.cache/huggingface"
export PIP_CACHE_DIR="$(pwd)/.cache/pip"

rm -rf .venv-export
python3 -m venv .venv-export
.venv-export/bin/python -m pip install --upgrade pip
.venv-export/bin/python -m pip install -r requirements-export.txt
.venv-export/bin/python scripts/export_models.py
rm -rf .venv-export
