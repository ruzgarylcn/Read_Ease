@echo off
setlocal
cd /d "%~dp0\.."

echo ReadEase yerel sunucu baslatiliyor (127.0.0.1:8765)...
if exist ".venv\Scripts\activate.bat" (
  call .venv\Scripts\activate.bat
)

python -m uvicorn backend.app:app --host 127.0.0.1 --port 8765
