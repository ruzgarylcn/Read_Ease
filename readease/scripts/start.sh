#!/usr/bin/env bash
set -euo pipefail

READEASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$READEASE_DIR/.." && pwd)"

# B6: Kök dizindeki derlenmiş frontend (dist/) yoksa ve Node varsa derle
if [ ! -d "$REPO_ROOT/dist" ]; then
  if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
    echo "dist/ klasörü bulunamadı; arayüz derleniyor (npm ci && npm run build)..."
    (cd "$REPO_ROOT" && npm ci && npm run build)
  else
    echo "UYARI: dist/ klasörü bulunamadı ve Node.js/npm kurulu değil."
    echo "ReadEase yalnızca API modunda başlatılıyor (http://127.0.0.1:8765/api/docs)."
  fi
fi

cd "$READEASE_DIR"

echo "ReadEase yerel sunucu başlatılıyor (http://127.0.0.1:8765)..."
if [ -d ".venv" ]; then
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi

python3 -m uvicorn backend.app:app --host 127.0.0.1 --port 8765
