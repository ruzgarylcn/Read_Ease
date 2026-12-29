"""Pydantic şema tanımları ve JSON doğrulama yardımcıları."""

from __future__ import annotations

import json
import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


class SimplifyItem(BaseModel):
    original: str
    simplified: str


class GlossaryEntry(BaseModel):
    term: str
    meaning: str


class SimplifyRequest(BaseModel):
    text: str = Field(min_length=1, max_length=60000)
    level: Literal[1, 2, 3] = 2
    quality_mode: bool = False


class SimplifyResponse(BaseModel):
    items: list[SimplifyItem]
    glossary: list[GlossaryEntry] = Field(default_factory=list)
    model_name: str = ""
    warnings: list[str] = Field(default_factory=list)


class SummarizeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=60000)


class SummarizeResponse(BaseModel):
    summary_sentences: list[str]


class DefineRequest(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    sentence: str = Field(min_length=1, max_length=2000)


class DefineResponse(BaseModel):
    meaning: str
    example: str = ""


class QuizRequest(BaseModel):
    text: str = Field(min_length=1, max_length=60000)
    retry: bool = False


class QuizQuestion(BaseModel):
    q: str
    options: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = Field(ge=0, le=3)
    explanation: str

    @field_validator("options")
    @classmethod
    def check_options_non_empty(cls, value: list[str]) -> list[str]:
        if any(not item.strip() for item in value):
            raise ValueError("Quiz seçenekleri boş olamaz.")
        return value


class QuizResponse(BaseModel):
    questions: list[QuizQuestion]


class TtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    rate: float = Field(default=1.0, ge=0.6, le=1.4)


class SessionRecord(BaseModel):
    oturum_id: str
    ogrenci_kodu: str
    tarih: str
    metin_id: str
    mod: Literal["orijinal", "sade"]
    seviye: Literal[1, 2, 3]
    sure_sn: int = Field(ge=1)
    kelime: int = Field(ge=0)
    wpm: int = Field(ge=0)
    quiz_dogru: int = Field(ge=0)
    quiz_toplam: int = Field(ge=0)
    memnuniyet: Optional[int] = Field(default=None, ge=1, le=5)
    olcum_tamam: int = Field(default=0, ge=0, le=1)


def extract_json_object(raw_text: str) -> dict:
    """LLM yanıtından markdown çiti olsa bile ilk geçerli JSON nesnesini çıkarır."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{[\s\S]*\})\s*```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        brace_match = re.search(r"(\{[\s\S]*\})", cleaned)
        if brace_match:
            cleaned = brace_match.group(1)
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("Beklenen JSON nesnesi alınamadı.")
    return parsed
