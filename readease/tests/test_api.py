"""Yerel FastAPI endpoint, SSE akış, iptal ve 13 kolonlu CSV testleri."""

import json
import sys
from pathlib import Path
from typing import Iterator, Optional

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import backend.app as app_module  # noqa: E402
from backend.app import app  # noqa: E402

client = TestClient(app)


class FakeEngine:
    """llama-cpp-python olmadan backend SSE ve kalite modunu doğrulayan sahte motor."""

    def __init__(self, bad_quality_json: bool = False) -> None:
        self.model_name = "fake-test-model.gguf"
        self.sha256 = "0" * 64
        self.cancelled = False
        self.bad_quality_json = bad_quality_json
        self.prompts_seen: list[str] = []

    def is_ready(self) -> bool:
        return True

    def load(self) -> None:
        return None

    def cancel(self) -> None:
        self.cancelled = True

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> str:
        self.prompts_seen.append(user_prompt)
        if "TASLAK:" in user_prompt:
            if self.bad_quality_json:
                return "bozuk-json-cikti"
            return json.dumps(
                {
                    "items": [{"original": "Güneş ışığı gerekir.", "simplified": "Bitki ışık alır."}],
                    "glossary": [{"term": "fotosentez", "meaning": "Bitkinin besin yapma yolu."}],
                },
                ensure_ascii=False,
            )
        return json.dumps(
            {
                "items": [{"original": "Güneş ışığı gerekir.", "simplified": "Bitkiye güneş ışığı gerekir."}],
                "glossary": [{"term": "fotosentez", "meaning": "Bitkilerin besin üretmesi."}],
            },
            ensure_ascii=False,
        )

    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> Iterator[str]:
        yield self.generate(system_prompt, user_prompt, max_tokens, temperature, top_p, stop)


def _parse_sse(raw: str) -> list[dict]:
    events: list[dict] = []
    for frame in raw.split("\n\n"):
        for line in frame.splitlines():
            if line.startswith("data:"):
                events.append(json.loads(line[5:].strip()))
    return events


def test_health_endpoint() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert "engine_name" in body


def test_engine_missing_returns_503_turkish(monkeypatch) -> None:
    monkeypatch.setattr(app_module, "engine", None)
    for path, payload in [
        ("/api/simplify", {"text": "Deneme cümlesi.", "level": 2}),
        ("/api/simplify/stream", {"text": "Deneme cümlesi.", "level": 2}),
        ("/api/summarize", {"text": "Deneme cümlesi."}),
        ("/api/define", {"word": "ışık", "sentence": "Güneş ışık verir."}),
    ]:
        res = client.post(path, json=payload)
        assert res.status_code == 503, f"{path} beklenen 503 yerine {res.status_code} döndü"
        detail = res.json()["detail"]
        assert any(k in detail for k in ("GGUF", "model")), f"Türkçe açıklama eksik: {detail}"


def test_sse_stream_event_order_and_quality_draft_preservation(monkeypatch) -> None:
    fake = FakeEngine(bad_quality_json=True)
    monkeypatch.setattr(app_module, "engine", fake)

    res = client.post(
        "/api/simplify/stream",
        json={"text": "Güneş ışığı gerekir.", "level": 2, "quality_mode": True},
    )
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")

    events = _parse_sse(res.text)
    types = [e["type"] for e in events]
    assert types[0] == "chunk_start"
    assert "items" in types
    assert "glossary" in types
    assert types[-1] == "done"

    # B3: Kalite kontrol istemine Python repr yerine geçerli JSON gönderilmiş olmalı.
    quality_prompts = [p for p in fake.prompts_seen if "TASLAK:" in p]
    assert len(quality_prompts) == 1
    draft_part = quality_prompts[0].split("TASLAK:\n", 1)[1]
    parsed_draft = json.loads(draft_part)
    assert parsed_draft["items"][0]["simplified"] == "Bitkiye güneş ışığı gerekir."

    # 2. geçiş bozuk JSON döndürdüğünde ilk geçerli taslak korunmalı.
    items_event = next(e for e in events if e["type"] == "items")
    assert items_event["items"][0]["simplified"] == "Bitkiye güneş ışığı gerekir."
    assert len(events[-1]["warnings"]) >= 1


def test_cancel_endpoint_calls_engine_cancel(monkeypatch) -> None:
    fake = FakeEngine()
    monkeypatch.setattr(app_module, "engine", fake)
    res = client.post("/api/cancel")
    assert res.status_code == 200
    assert res.json() == {"ok": True}
    assert fake.cancelled is True


def test_csv_export_has_13_columns_including_olcum_tamam() -> None:
    session_payload = {
        "oturum_id": "test-oturum-1",
        "ogrenci_kodu": "OGR-TEST",
        "tarih": "2026-01-01T10:00:00Z",
        "metin_id": "fen-fotosentez",
        "mod": "sade",
        "seviye": 2,
        "sure_sn": 90,
        "kelime": 180,
        "wpm": 120,
        "quiz_dogru": 4,
        "quiz_toplam": 5,
        "memnuniyet": 5,
        "olcum_tamam": 1,
    }
    post_res = client.post("/api/sessions", json=session_payload)
    assert post_res.status_code == 200

    res = client.get("/api/sessions/csv")
    assert res.status_code == 200
    header_cols = res.text.strip().splitlines()[0].split(",")
    assert len(header_cols) == 13
    assert header_cols[-1] == "olcum_tamam"
    assert "OGR-TEST" in res.text

    # Test sonrası temizle
    client.delete("/api/data")


def test_nullable_comprehension_csv_empty_cells() -> None:
    session_payload = {
        "oturum_id": "test-oturum-null",
        "ogrenci_kodu": "OGR-NULL",
        "tarih": "2026-01-02T10:00:00Z",
        "metin_id": "fen-fotosentez",
        "mod": "orijinal",
        "seviye": 1,
        "sure_sn": 60,
        "kelime": 120,
        "wpm": 120,
        "quiz_dogru": None,
        "quiz_toplam": None,
        "memnuniyet": None,
        "olcum_tamam": 1,
    }
    post_res = client.post("/api/sessions", json=session_payload)
    assert post_res.status_code == 200

    res = client.get("/api/sessions/csv")
    assert res.status_code == 200
    lines = res.text.strip().splitlines()
    assert len(lines) >= 2
    assert lines[0].split(",")[9:12] == ["quiz_dogru", "quiz_toplam", "memnuniyet"]
    data_line = next(line for line in lines[1:] if line.startswith("OGR-NULL,"))
    cols = data_line.split(",")
    assert len(cols) == 13
    assert cols[9] == ""
    assert cols[10] == ""
    assert cols[11] == ""
    assert cols[12] == "1"

    client.delete("/api/data")

