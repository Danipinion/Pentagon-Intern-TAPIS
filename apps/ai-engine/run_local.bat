@echo off
cd /d "%~dp0"
set "HF_HOME=%~dp0.cache\huggingface"
set "PIP_CACHE_DIR=%~dp0.cache\pip"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
    .venv\Scripts\python.exe -m pip install --upgrade pip
    .venv\Scripts\python.exe -m pip install -r requirements.txt
    .venv\Scripts\python.exe -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab')"
)
if not exist ".env" (
    copy .env.example .env
)
.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
