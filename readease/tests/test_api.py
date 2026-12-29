"""Yerel FastAPI endpoint duman testleri."""

import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.app import app

client = TestClient(app)


def test_health_endpoint() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert "engine_name" in body


def test_csv_export_endpoint() -> None:
    res = client.get("/api/sessions/csv")
    assert res.status_code == 200
    assert "ogrenci_kodu" in res.text
