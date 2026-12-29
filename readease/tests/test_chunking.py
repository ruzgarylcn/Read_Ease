"""Metin parçalama ve WPM hesaplama birim testleri."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.metrics import build_anonymous_csv, calculate_wpm, chunk_text_by_sentences


def test_chunking_respects_sentence_boundaries() -> None:
    sentence = "Bitkiler güneş ışığı ve su kullanarak besin üretir."
    text = " ".join([sentence] * 80)  # ~560 kelime
    chunks = chunk_text_by_sentences(text, min_words=200, max_words=300)
    assert len(chunks) >= 2
    assert all(ch.endswith(".") for ch in chunks)


def test_calculate_wpm() -> None:
    assert calculate_wpm(300, 120) == 150
    assert calculate_wpm(0, 60) == 0
    assert calculate_wpm(100, 0) == 0


def test_anonymous_csv_contains_no_name_column() -> None:
    csv_out = build_anonymous_csv(
        [
            {
                "ogrenci_kodu": "OGR-01",
                "oturum_id": "OTR-1",
                "tarih": "2026-12-29",
                "metin_id": "sample-fen-fotosentez",
                "mod": "sade",
                "seviye": 2,
                "sure_sn": 120,
                "kelime": 300,
                "wpm": 150,
                "quiz_dogru": 4,
                "quiz_toplam": 5,
                "memnuniyet": 5,
            }
        ]
    )
    header = csv_out.splitlines()[0]
    assert "isim" not in header.lower()
    assert "ogrenci_kodu" in header
    assert "OGR-01" in csv_out
