"""
ONNX Runtime GenAI ve Ollama için arayüz seviyesinde adapter iskeletleri.
Not: Phi-3-mini'nin Türkçesi zayıf olduğundan varsayılan seçilmez; yalnızca ONNX örneği olarak anılır.
"""

from __future__ import annotations

import json
import urllib.request
from typing import Iterator, Optional

from .base import Engine


class OnnxGenAiEngineAdapter(Engine):
    """ONNX Runtime GenAI adapter iskeleti (kurulum için README_TR.md dosyasına bakın)."""

    def __init__(self, model_dir: str) -> None:
        self.model_dir = model_dir
        self.name = "onnx-genai"
        self.model_name = f"ONNX ({model_dir})"
        self.sha256 = "ONNX dizin doğrulaması henüz etkinleştirilmedi"

    def is_ready(self) -> bool:
        return False

    def load(self) -> None:
        raise NotImplementedError(
            "ONNX Runtime GenAI adapter iskeletidir. onnxruntime-genai kurulumu sonrası "
            "Model ve Generator çağrıları buraya bağlanmalıdır."
        )

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> str:
        raise NotImplementedError("ONNX Runtime GenAI adapter etkin değil.")

    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
    ) -> Iterator[str]:
        raise NotImplementedError("ONNX Runtime GenAI adapter etkin değil.")

    def cancel(self) -> None:
        return None


class OllamaLocalEngineAdapter(Engine):
    """Yalnızca 127.0.0.1 üzerindeki yerel Ollama servisiyle konuşan adapter."""

    def __init__(self, model: str = "qwen2.5:3b", host: str = "http://127.0.0.1:11434") -> None:
        if not host.startswith(("http://127.0.0.1", "http://localhost")):
            raise ValueError("Gizlilik kuralı gereği Ollama yalnızca localhost adresinde kullanılabilir.")
        self.host = host.rstrip("/")
        self.name = "ollama-local"
        self.model_name = model
        self.sha256 = "Ollama yerel manifest"
        self._cancelled = False

    def is_ready(self) -> bool:
        try:
            with urllib.request.urlopen(f"{self.host}/api/tags", timeout=1.5) as resp:
                return resp.status == 200
        except Exception:
            return False

    def load(self) -> None:
        return None

    def cancel(self) -> None:
        self._cancelled = True

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> str:
        payload = json.dumps(
            {
                "model": self.model_name,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "stream": False,
                "options": {
                    "temperature": temperature,
                    "top_p": top_p,
                    "num_predict": max_tokens,
                    "num_ctx": 4096,
                },
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{self.host}/api/chat",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data["message"]["content"]

    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
    ) -> Iterator[str]:
        self._cancelled = False
        text = self.generate(system_prompt, user_prompt, max_tokens, temperature, top_p)
        if not self._cancelled:
            yield text
