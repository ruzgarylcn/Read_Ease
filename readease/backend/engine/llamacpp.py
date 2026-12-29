"""llama-cpp-python tabanlı GGUF yerel çıkarım motoru."""

from __future__ import annotations

import hashlib
import os
import threading
from pathlib import Path
from typing import Iterator, Optional

from .base import Engine


def compute_sha256(file_path: Path) -> str:
    """Büyük GGUF dosyaları için bellek dostu SHA-256 özeti hesaplar."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def resolve_thread_count() -> int:
    """READEASE_THREADS env öncelikli, ardından fiziksel çekirdek sayısını döndürür."""
    override = os.environ.get("READEASE_THREADS")
    if override:
        try:
            parsed = int(override)
            if parsed >= 1:
                return parsed
        except ValueError:
            pass
    try:
        import psutil  # type: ignore

        physical = psutil.cpu_count(logical=False)
        if physical and physical >= 1:
            return physical
    except Exception:
        pass
    return max(1, os.cpu_count() or 4)


class LlamaCppEngine(Engine):
    """
    8 GB RAM / 4 çekirdek CPU hedef donanımı için optimize edilmiş GGUF motoru.
    Varsayılan profil: Qwen2.5-3B-Instruct Q4_K_M (~2 GB).
    """

    def __init__(self, model_path: str | Path, n_ctx: int = 4096) -> None:
        self.model_path = Path(model_path)
        self.n_ctx = n_ctx
        self.n_threads = resolve_thread_count()
        self.name = "llama-cpp"
        self.model_name = self.model_path.name
        self.sha256 = ""
        self._llm = None
        self._lock = threading.Lock()
        self._cancel_event = threading.Event()

    def is_ready(self) -> bool:
        return self._llm is not None

    def load(self) -> None:
        if self._llm is not None:
            return
        if not self.model_path.exists():
            raise FileNotFoundError(f"Model dosyası bulunamadı: {self.model_path}")

        self.sha256 = compute_sha256(self.model_path)
        from llama_cpp import Llama  # type: ignore

        with self._lock:
            if self._llm is not None:
                return
            self._llm = Llama(
                model_path=str(self.model_path),
                n_ctx=self.n_ctx,
                n_threads=self.n_threads,
                n_gpu_layers=0,
                use_mmap=True,
                verbose=False,
            )
            # Açılışta kısa warm-up isteği (ilk token gecikmesini azaltır)
            self._llm.create_chat_completion(
                messages=[{"role": "user", "content": "Merhaba"}],
                max_tokens=4,
                temperature=0.0,
            )

    def cancel(self) -> None:
        self._cancel_event.set()

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> str:
        # B2: generate() stream_generate üzerinden yürür; böylece /api/cancel her iki yolu da keser.
        parts: list[str] = []
        for token in self.stream_generate(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            stop=stop,
        ):
            parts.append(token)
        return "".join(parts)

    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> Iterator[str]:
        self.load()
        self._cancel_event.clear()
        with self._lock:
            stream = self._llm.create_chat_completion(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                max_tokens=max_tokens,
                temperature=temperature,
                top_p=top_p,
                stop=stop,
                stream=True,
            )
            for chunk in stream:
                if self._cancel_event.is_set():
                    break
                delta = chunk["choices"][0].get("delta", {})
                token = delta.get("content")
                if token:
                    yield token
