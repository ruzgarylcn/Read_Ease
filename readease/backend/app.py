"""
ReadEase yerel FastAPI sunucusu.
Güvenlik: Yalnızca 127.0.0.1 adresine bind edilir; telemetri ve dış ağ çağrısı yoktur.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Iterator, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .db import init_db, list_sessions, save_session, wipe_all_data
from .engine.llamacpp import LlamaCppEngine
from .metrics import build_anonymous_csv, chunk_text_by_sentences
from .prompts import (
    DEFAULT_GENERATION_PARAMS,
    GLOSSARY_SYSTEM_PROMPT,
    JSON_RETRY_REMINDER,
    QUALITY_CHECK_PROMPT,
    SIMPLIFY_SYSTEM_PROMPT,
    SIMPLIFY_USER_TEMPLATE,
    SUMMARY_SYSTEM_PROMPT,
)
from .quiz import generate_quiz_with_engine
from .schemas import (
    DefineRequest,
    DefineResponse,
    QuizRequest,
    SessionRecord,
    SimplifyItem,
    SimplifyRequest,
    SimplifyResponse,
    SummarizeRequest,
    SummarizeResponse,
    TtsRequest,
    extract_json_object,
)
from .tts import is_piper_available, synthesize_wav

BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"
# B6: Kök dizindeki derlenmiş Vite çıktısı (../dist) varsayılan; env ile geçersiz kılınabilir.
FRONTEND_DIST = Path(os.environ.get("READEASE_FRONTEND_DIST", str(BASE_DIR.parent / "dist")))


def detect_ram_profile() -> str:
    try:
        import psutil  # type: ignore

        gb = psutil.virtual_memory().total / (1024 ** 3)
        if gb <= 5.5:
            return f"Düşük ({gb:.1f} GB RAM → Qwen2.5-1.5B-Instruct Q4_K_M)"
        if gb >= 14.0:
            return f"Yüksek ({gb:.1f} GB RAM → Turkish-Gemma-9b-T1 veya Llama-3.1-8B Q4_K_M)"
        return f"Standart ({gb:.1f} GB RAM → Qwen2.5-3B-Instruct Q4_K_M)"
    except Exception:
        return "Standart (8 GB RAM önerisi: Qwen2.5-3B-Instruct Q4_K_M)"


def discover_default_model() -> Optional[Path]:
    env_model = os.environ.get("READEASE_MODEL_PATH")
    if env_model and Path(env_model).exists():
        return Path(env_model)
    if MODELS_DIR.exists():
        candidates = sorted(MODELS_DIR.glob("*.gguf"))
        if candidates:
            return candidates[0]
    return None


init_db()
model_path = discover_default_model()
engine: Optional[LlamaCppEngine] = LlamaCppEngine(model_path) if model_path else None

app = FastAPI(title="ReadEase Yerel API", docs_url="/api/docs", redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:8765",
        "http://localhost:8765",
        "http://127.0.0.1:3000",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


def _sse_frame(payload: dict) -> str:
    """Tek satırlık JSON ile SSE çerçevesi üretir."""
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _simplify_chunk(chunk: str, level: int, quality_mode: bool) -> tuple[list[dict], list[dict], list[str]]:
    """Tek bir metin parçasını yerel LLM ile sadeleştirir; kalite modunda geçerli JSON taslağını korur."""
    assert engine is not None
    warnings: list[str] = []
    user_msg = SIMPLIFY_USER_TEMPLATE.format(level=level, chunk=chunk)
    parsed: Optional[dict] = None

    for attempt in range(2):
        prompt_msg = user_msg if attempt == 0 else f"{JSON_RETRY_REMINDER}\n\n{user_msg}"
        raw = engine.generate(
            system_prompt=SIMPLIFY_SYSTEM_PROMPT,
            user_prompt=prompt_msg,
            max_tokens=DEFAULT_GENERATION_PARAMS["max_tokens_simplify"],
            temperature=DEFAULT_GENERATION_PARAMS["temperature"],
            top_p=DEFAULT_GENERATION_PARAMS["top_p"],
        )
        try:
            parsed = extract_json_object(raw)
            break
        except Exception:
            continue

    if parsed is None:
        warnings.append("Bir parçada geçerli JSON alınamadı, orijinal metin korundu.")
        return [{"original": chunk, "simplified": chunk}], [], warnings

    if quality_mode:
        # B3: Python repr yerine geçerli JSON gönder; 2. geçiş bozulursa ilk geçerli taslağı koru.
        draft_json = json.dumps(parsed, ensure_ascii=False)
        raw_check = engine.generate(
            system_prompt=SIMPLIFY_SYSTEM_PROMPT,
            user_prompt=f"{QUALITY_CHECK_PROMPT}\n\nORİJİNAL:\n{chunk}\n\nTASLAK:\n{draft_json}",
            max_tokens=DEFAULT_GENERATION_PARAMS["max_tokens_simplify"],
            temperature=0.2,
            top_p=0.9,
        )
        try:
            checked = extract_json_object(raw_check)
            if isinstance(checked.get("items"), list):
                parsed = checked
            else:
                warnings.append("Kalite kontrol çıktısı şemaya uymadı; ilk geçerli taslak korundu.")
        except Exception:
            warnings.append("Kalite kontrol geçerli JSON üretemedi; ilk geçerli taslak korundu.")

    items: list[dict] = []
    for item in parsed.get("items", []):
        if isinstance(item, dict) and "original" in item and "simplified" in item:
            items.append({"original": str(item["original"]), "simplified": str(item["simplified"])})

    glossary: list[dict] = []
    for entry in parsed.get("glossary", []):
        if isinstance(entry, dict) and "term" in entry and "meaning" in entry:
            glossary.append({"term": str(entry["term"]), "meaning": str(entry["meaning"])})

    if not items:
        warnings.append("Parçada sadeleştirme öğesi üretilmedi, orijinal metin korundu.")
        items.append({"original": chunk, "simplified": chunk})

    return items, glossary, warnings


@app.get("/api/health")
def health() -> dict:
    return {
        "ok": True,
        "llm_ready": engine is not None,
        "engine_name": (
            f"Yerel LLM bağlı · {engine.model_name}" if engine is not None else "Kural motoru (önizleme)"
        ),
        "model_name": engine.model_name if engine else "Yüklü GGUF modeli bulunamadı",
        "sha256": engine.sha256 if (engine and engine.sha256) else "Model yüklendiğinde hesaplanır",
        "piper_available": is_piper_available(),
        "ram_profile": detect_ram_profile(),
    }


@app.post("/api/simplify", response_model=SimplifyResponse)
def simplify(req: SimplifyRequest) -> SimplifyResponse:
    if engine is None:
        raise HTTPException(
            status_code=503,
            detail="models/ klasöründe GGUF modeli bulunamadı. readease/scripts/setup_model.py çalıştırın.",
        )

    chunks = chunk_text_by_sentences(req.text, min_words=400, max_words=600)
    all_items: list[SimplifyItem] = []
    glossary_map: dict[str, str] = {}
    warnings: list[str] = []

    for chunk in chunks:
        items, glossary, chunk_warnings = _simplify_chunk(chunk, req.level, req.quality_mode)
        all_items.extend(SimplifyItem(**item) for item in items)
        for entry in glossary:
            glossary_map[entry["term"]] = entry["meaning"]
        warnings.extend(chunk_warnings)

    return SimplifyResponse(
        items=all_items,
        glossary=[{"term": k, "meaning": v} for k, v in glossary_map.items()],
        model_name=engine.model_name,
        warnings=warnings,
    )


@app.post("/api/simplify/stream")
def simplify_stream(req: SimplifyRequest) -> StreamingResponse:
    """
    B1: Parça bazlı SSE akışı (text/event-stream).
    Olay sırası: chunk_start → items → glossary (varsa) → ... → done | error.
    """
    if engine is None:
        raise HTTPException(
            status_code=503,
            detail="Yerel GGUF modeli bulunamadı. readease/scripts/setup_model.py çalıştırın.",
        )

    chunks = chunk_text_by_sentences(req.text, min_words=400, max_words=600)
    total = len(chunks)

    def event_stream() -> Iterator[str]:
        warnings: list[str] = []
        try:
            for idx, chunk in enumerate(chunks):
                yield _sse_frame({"type": "chunk_start", "index": idx, "total": total})
                items, glossary, chunk_warnings = _simplify_chunk(chunk, req.level, req.quality_mode)
                warnings.extend(chunk_warnings)
                yield _sse_frame({"type": "items", "items": items})
                if glossary:
                    yield _sse_frame({"type": "glossary", "glossary": glossary})
            yield _sse_frame(
                {
                    "type": "done",
                    "model_name": engine.model_name if engine else "",
                    "warnings": warnings,
                }
            )
        except GeneratorExit:
            if engine is not None:
                engine.cancel()
            raise
        except Exception as exc:
            yield _sse_frame(
                {
                    "type": "error",
                    "message": f"Yerel LLM akışı sırasında hata oluştu: {exc}",
                }
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream; charset=utf-8",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/cancel")
def cancel_generation() -> dict:
    if engine is not None:
        engine.cancel()
    return {"ok": True}


@app.post("/api/summarize", response_model=SummarizeResponse)
def summarize(req: SummarizeRequest) -> SummarizeResponse:
    if engine is None:
        raise HTTPException(status_code=503, detail="Yerel GGUF modeli bulunamadı.")
    raw = engine.generate(
        system_prompt=SUMMARY_SYSTEM_PROMPT,
        user_prompt=f"METİN:\n{req.text}",
        max_tokens=DEFAULT_GENERATION_PARAMS["max_tokens_summarize"],
        temperature=DEFAULT_GENERATION_PARAMS["temperature"],
        top_p=DEFAULT_GENERATION_PARAMS["top_p"],
    )
    data = extract_json_object(raw)
    sentences = [str(s) for s in data.get("summary_sentences", [])][:5]
    return SummarizeResponse(summary_sentences=sentences)


@app.post("/api/define", response_model=DefineResponse)
def define_word(req: DefineRequest) -> DefineResponse:
    if engine is None:
        raise HTTPException(status_code=503, detail="Yerel GGUF modeli bulunamadı.")
    sys_prompt = GLOSSARY_SYSTEM_PROMPT.format(word=req.word, sentence=req.sentence)
    raw = engine.generate(
        system_prompt=sys_prompt,
        user_prompt=req.word,
        max_tokens=DEFAULT_GENERATION_PARAMS["max_tokens_define"],
        temperature=DEFAULT_GENERATION_PARAMS["temperature"],
        top_p=DEFAULT_GENERATION_PARAMS["top_p"],
    )
    data = extract_json_object(raw)
    return DefineResponse(
        meaning=str(data.get("meaning", "")),
        example=str(data.get("example", "")),
    )


@app.post("/api/quiz")
def quiz(req: QuizRequest):
    if engine is None:
        raise HTTPException(status_code=503, detail="Yerel GGUF modeli bulunamadı.")
    try:
        return generate_quiz_with_engine(engine, req.text)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/tts")
def tts_wav(req: TtsRequest) -> Response:
    try:
        audio_bytes = synthesize_wav(req.text, rate=req.rate)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return Response(content=audio_bytes, media_type="audio/wav")


@app.post("/api/sessions")
def create_session(record: SessionRecord) -> dict:
    save_session(record.model_dump())
    return {"ok": True, "oturum_id": record.oturum_id}


@app.get("/api/sessions")
def get_sessions(student_code: Optional[str] = None) -> list[dict]:
    return list_sessions(student_code=student_code)


@app.get("/api/sessions/csv")
def export_sessions_csv() -> PlainTextResponse:
    csv_text = build_anonymous_csv(list_sessions())
    return PlainTextResponse(content=csv_text, media_type="text/csv; charset=utf-8")


@app.delete("/api/data")
def delete_all_data() -> dict:
    wipe_all_data()
    return {"ok": True}


# B6: Prod modda derlenmiş kök frontend çıktısını aynı porttan (8765) sun
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="static")
