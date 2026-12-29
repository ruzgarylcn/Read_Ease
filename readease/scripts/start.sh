#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "ReadEase yerel sunucu başlatılıyor (127.0.0.1:8765)..."
if [ -d ".venv" ]; then
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi

python3 -m uvicorn backend.app:app --host 127.0.0.1 --port 8765
