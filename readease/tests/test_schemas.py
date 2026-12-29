"""JSON şema doğrulama ve ayrıştırma birim testleri."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.schemas import QuizResponse, extract_json_object


def test_extract_json_from_markdown_fence() -> None:
    raw = '```json\n{"summary_sentences": ["Kısa bir özet."]}\n```'
    data = extract_json_object(raw)
    assert data["summary_sentences"] == ["Kısa bir özet."]


def test_quiz_schema_validation_success() -> None:
    payload = {
        "questions": [
            {
                "q": "Fotosentez için ne gerekir?",
                "options": ["Işık", "Buz", "Tuz", "Taş"],
                "answer_index": 0,
                "explanation": "Metinde güneş ışığı gerektiği belirtiliyor.",
            }
        ]
    }
    parsed = QuizResponse.model_validate(payload)
    assert len(parsed.questions) == 1


def test_quiz_schema_rejects_bad_answer_index() -> None:
    payload = {
        "questions": [
            {
                "q": "Soru?",
                "options": ["A", "B", "C", "D"],
                "answer_index": 5,
                "explanation": "Açıklama",
            }
        ]
    }
    with pytest.raises(Exception):
        QuizResponse.model_validate(payload)
