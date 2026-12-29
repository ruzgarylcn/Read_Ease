"""Quiz üretimi, JSON şema doğrulama ve yerel skorlama yardımcıları."""

from __future__ import annotations

from .engine.base import Engine
from .prompts import DEFAULT_GENERATION_PARAMS, JSON_RETRY_REMINDER, QUIZ_SYSTEM_PROMPT
from .schemas import QuizResponse, extract_json_object


def generate_quiz_with_engine(engine: Engine, text: str) -> QuizResponse:
    """
    Metinden 4 şıklı 5 soru üretir.
    JSON bozuksa 1 kez yalnızca geçerli JSON uyarısıyla yeniden dener.
    """
    last_error: Exception | None = None
    for attempt in range(2):
        user_prompt = f"METİN:\n{text}"
        if attempt == 1:
            user_prompt = f"{JSON_RETRY_REMINDER}\n\n{user_prompt}"
        raw = engine.generate(
            system_prompt=QUIZ_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            max_tokens=DEFAULT_GENERATION_PARAMS["max_tokens_quiz"],
            temperature=DEFAULT_GENERATION_PARAMS["temperature"],
            top_p=DEFAULT_GENERATION_PARAMS["top_p"],
        )
        try:
            data = extract_json_object(raw)
            return QuizResponse.model_validate(data)
        except Exception as exc:
            last_error = exc
            continue
    raise ValueError(f"Geçerli quiz JSON çıktısı alınamadı: {last_error}")


def score_quiz(quiz: QuizResponse, user_answers: list[int]) -> tuple[int, int]:
    """Tamamen yerel skorlama: (doğru sayısı, toplam soru) döndürür."""
    total = len(quiz.questions)
    correct = sum(
        1
        for idx, q in enumerate(quiz.questions)
        if idx < len(user_answers) and user_answers[idx] == q.answer_index
    )
    return correct, total
