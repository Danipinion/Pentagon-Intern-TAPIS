if (Test-Path ".venv-export") {
    Remove-Item -Recurse -Force .venv-export
}
python -m venv .venv-export
.\.venv-export\Scripts\python.exe -m pip install --upgrade pip
.\.venv-export\Scripts\python.exe -m pip install -r requirements-export.txt
.\.venv-export\Scripts\python.exe scripts\export_models.py
Remove-Item -Recurse -Force .venv-export
