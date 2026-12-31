"""Okuma hızı (WPM) hesabı, metin parçalama ve anonim CSV dışa aktarımı."""

from __future__ import annotations

import csv
import io
import re
from typing import Any

CSV_COLUMNS = [
    "ogrenci_kodu",
    "oturum_id",
    "tarih",
    "metin_id",
    "mod",
    "seviye",
    "sure_sn",
    "kelime",
    "wpm",
    "quiz_dogru",
    "quiz_toplam",
    "memnuniyet",
    "olcum_tamam",
]


def count_words(text: str) -> int:
    cleaned = text.strip()
    if not cleaned:
        return 0
    return len([w for w in cleaned.split() if w])


def calculate_wpm(word_count: int, active_seconds: int) -> int:
    if word_count <= 0 or active_seconds <= 0:
        return 0
    return round(word_count / (active_seconds / 60.0))


def split_sentences(text: str) -> list[str]:
    normalized = re.sub(r"\s+", " ", text).strip()
    if not normalized:
        return []
    parts = re.split(r"(?<=[.!?…])\s+", normalized)
    return [p.strip() for p in parts if p.strip()]


def chunk_text_by_sentences(text: str, min_words: int = 400, max_words: int = 600) -> list[str]:
    """Uzun metni cümle sınırlarından 400-600 kelimelik parçalara böler."""
    sentences = split_sentences(text)
    chunks: list[str] = []
    bucket: list[str] = []
    bucket_words = 0

    for sentence in sentences:
        w = count_words(sentence)
        if bucket_words > 0 and bucket_words + w > max_words:
            chunks.append(" ".join(bucket))
            bucket = [sentence]
            bucket_words = w
        else:
            bucket.append(sentence)
            bucket_words += w
            if min_words <= bucket_words <= max_words:
                chunks.append(" ".join(bucket))
                bucket = []
                bucket_words = 0

    if bucket:
        chunks.append(" ".join(bucket))
    return chunks


def build_anonymous_csv(sessions: list[dict[str, Any]]) -> str:
    """Kişisel veri içermeyen 13 kolonlu anonim CSV metni üretir."""
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=CSV_COLUMNS, extrasaction="ignore")
    writer.writeheader()
    for row in sessions:
        safe_row = dict(row)
        for col in ("quiz_dogru", "quiz_toplam", "memnuniyet"):
            if safe_row.get(col) is None:
                safe_row[col] = ""
        safe_row["olcum_tamam"] = 1 if row.get("olcum_tamam") == 1 else 0
        writer.writerow(safe_row)
    return output.getvalue()
