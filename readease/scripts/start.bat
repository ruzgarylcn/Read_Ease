@echo off
setlocal
set "READEASE_DIR=%~dp0.."
for %%I in ("%READEASE_DIR%\..") do set "REPO_ROOT=%%~fI"

if not exist "%REPO_ROOT%\dist" (
  where node >nul 2>nul
  if %errorlevel%==0 (
    echo dist\ klasoru bulunamadi; arayuz derleniyor ^(npm ci ^&^& npm run build^)...
    pushd "%REPO_ROOT%"
    call npm ci && call npm run build
    popd
  ) else (
    echo UYARI: dist\ klasoru bulunamadi ve Node.js kurulu degil.
    echo ReadEase yalnizca API modunda baslatiliyor ^(http://127.0.0.1:8765/api/docs^).
  )
)

cd /d "%READEASE_DIR%"
echo ReadEase yerel sunucu baslatiliyor (http://127.0.0.1:8765)...
if exist ".venv\Scripts\activate.bat" (
  call .venv\Scripts\activate.bat
)

python -m uvicorn backend.app:app --host 127.0.0.1 --port 8765
