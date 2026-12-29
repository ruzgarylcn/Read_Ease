"""ReadEase yerel çıkarım motoru soyutlaması."""

from abc import ABC, abstractmethod
from typing import Iterator, Optional


class Engine(ABC):
    """Tüm yerel LLM çıkarım motorları için ortak arayüz."""

    name: str = "base"
    model_name: str = "bilinmiyor"
    sha256: str = ""

    @abstractmethod
    def is_ready(self) -> bool:
        """Modelin bellekte yüklü ve çıkarıma hazır olup olmadığını döndürür."""

    @abstractmethod
    def load(self) -> None:
        """Modeli lazy-load yöntemiyle yükler ve kısa bir warm-up çalıştırır."""

    @abstractmethod
    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
        stop: Optional[list[str]] = None,
    ) -> str:
        """Tek seferlik senkron metin üretimi."""

    @abstractmethod
    def stream_generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 1024,
        temperature: float = 0.3,
        top_p: float = 0.9,
    ) -> Iterator[str]:
        """Parça parça (streaming) metin üretimi."""

    @abstractmethod
    def cancel(self) -> None:
        """Devam eden çıkarımı güvenli biçimde durdurur."""
