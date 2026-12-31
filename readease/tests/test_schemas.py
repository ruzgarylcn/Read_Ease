"""JSON şema doğrulama, ayrıştırma ve olcum_tamam uyumluluk testleri."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.metrics import CSV_COLUMNS, build_anonymous_csv  # noqa: E402
from backend.schemas import SessionRecord, extract_json_object  # noqa: E402


def test_extract_json_from_markdown_fence() -> None:
    raw = '```json\n{"summary_sentences": ["Kısa bir özet."]}\n```'
    data = extract_json_object(raw)
    assert data["summary_sentences"] == ["Kısa bir özet."]


def test_session_record_olcum_tamam_and_legacy_compat() -> None:
    base = {
        "oturum_id": "s-1",
        "ogrenci_kodu": "OGR-01",
        "tarih": "2026-01-01",
        "metin_id": "fen-fotosentez",
        "mod": "orijinal",
        "seviye": 2,
        "sure_sn": 60,
        "kelime": 120,
        "wpm": 120,
        "quiz_dogru": 3,
        "quiz_toplam": 5,
        "memnuniyet": 4,
    }
    legacy = SessionRecord.model_validate(base)
    assert legacy.olcum_tamam == 0

    completed = SessionRecord.model_validate({**base, "olcum_tamam": 1})
    assert completed.olcum_tamam == 1

    with pytest.raises(Exception):
        SessionRecord.model_validate({**base, "olcum_tamam": 2})


def test_csv_defaults_missing_olcum_tamam_to_zero() -> None:
    legacy_row = {
        "ogrenci_kodu": "OGR-02",
        "oturum_id": "old-1",
        "tarih": "2025-12-01",
        "metin_id": "tarih-kervansaray",
        "mod": "sade",
        "seviye": 2,
        "sure_sn": 100,
        "kelime": 200,
        "wpm": 120,
        "quiz_dogru": 4,
        "quiz_toplam": 5,
        "memnuniyet": 5,
    }
    csv_text = build_anonymous_csv([legacy_row])
    lines = csv_text.strip().splitlines()
    assert lines[0].split(",") == CSV_COLUMNS
    assert len(CSV_COLUMNS) == 13
    assert lines[1].endswith(",0")


def test_session_record_nullable_comprehension_and_csv() -> None:
    record = SessionRecord.model_validate(
        {
            "oturum_id": "s-null",
            "ogrenci_kodu": "OGR-03",
            "tarih": "2026-01-03",
            "metin_id": "edebiyat-mektup",
            "mod": "sade",
            "seviye": 3,
            "sure_sn": 80,
            "kelime": 160,
            "wpm": 120,
            "quiz_dogru": None,
            "quiz_toplam": None,
            "memnuniyet": None,
            "olcum_tamam": 1,
        }
    )
    assert record.quiz_dogru is None
    assert record.quiz_toplam is None
    csv_text = build_anonymous_csv([record.model_dump()])
    lines = csv_text.strip().splitlines()
    assert lines[0].split(",") == CSV_COLUMNS
    cols = lines[1].split(",")
    assert len(cols) == 13
    assert cols[9] == ""
    assert cols[10] == ""
    assert cols[11] == ""
    assert cols[12] == "1"

