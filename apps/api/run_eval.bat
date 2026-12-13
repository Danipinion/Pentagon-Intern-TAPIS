@echo off
cd /d "%~dp0"
set "PY_BIN=..\..\ai-engine\.venv\Scripts\python.exe"
if not exist "%PY_BIN%" set "PY_BIN=python"
"%PY_BIN%" eval_suite.py %*
exit /b %errorlevel%
