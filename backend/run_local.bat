@echo off
cd /d "%~dp0"
set GOOS=windows
set GOARCH=amd64
set CGO_ENABLED=0
go build -p 1 -ldflags="-s -w" -o tapis-backend.exe .
if errorlevel 1 exit /b 1
tapis-backend.exe
