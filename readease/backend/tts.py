"""Piper TTS (tr_TR-dfki-medium) yerel WAV sentezi fallback servisi."""

from __future__ import annotations

import io
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Optional

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_PIPER_MODEL = MODELS_DIR / "tr_TR-dfki-medium.onnx"
DEFAULT_PIPER_CONFIG = MODELS_DIR / "tr_TR-dfki-medium.onnx.json"

_voice_cache: dict[str, object] = {}


def _has_piper_python_api() -> bool:
    try:
        from piper import PiperVoice  # type: ignore  # noqa: F401

        return True
    except Exception:
        return False


def is_piper_available(model_path: Path = DEFAULT_PIPER_MODEL) -> bool:
    """Piper Python API veya CLI ve Türkçe ses modeli yerelde mevcut mu kontrol eder."""
    if not model_path.exists():
        return False
    return _has_piper_python_api() or shutil.which("piper") is not None


def _compute_length_scale(rate: float) -> float:
    return round(max(0.65, min(1.65, 1.0 / max(0.6, min(1.4, rate)))), 2)


def _synthesize_with_python_api(text: str, length_scale: float, model_path: Path) -> Optional[bytes]:
    try:
        from piper import PiperVoice  # type: ignore
    except Exception:
        return None

    key = str(model_path.resolve())
    voice = _voice_cache.get(key)
    if voice is None:
        voice = PiperVoice.load(str(model_path))
        _voice_cache[key] = voice

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav_file:
        try:
            # Güncel piper-tts sürümü: SynthesisConfig(length_scale=...)
            from piper import SynthesisConfig  # type: ignore

            cfg = SynthesisConfig(length_scale=length_scale)
            voice.synthesize_wav(text, wav_file, syn_config=cfg)
        except Exception:
            # Eski piper-tts sürümleriyle uyumluluk (kwargs arayüzü)
            voice.synthesize(text, wav_file, length_scale=length_scale)
    return buf.getvalue()


def synthesize_wav(text: str, rate: float = 1.0, model_path: Path = DEFAULT_PIPER_MODEL) -> bytes:
    """
    Metni tamamen yerel Piper TTS ile WAV baytlarına dönüştürür.
    Öncelik 1: Python piper API (Windows'ta PATH gerektirmez).
    Öncelik 2: piper CLI subprocess.
    Bulut servisi kullanılmaz.
    """
    if not is_piper_available(model_path):
        raise RuntimeError(
            "Yerel Piper TTS veya tr_TR-dfki-medium modeli bulunamadı. "
            "pip install piper-tts ve python scripts/setup_model.py --with-piper komutlarını çalıştırın."
        )

    length_scale = _compute_length_scale(rate)

    if _has_piper_python_api():
        wav_bytes = _synthesize_with_python_api(text, length_scale, model_path)
        if wav_bytes:
            return wav_bytes

    if shutil.which("piper") is None:
        raise RuntimeError(
            "Piper Python API sentezleyemedi ve 'piper' CLI PATH içinde bulunamadı."
        )

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        out_path = Path(tmp.name)

    try:
        subprocess.run(
            [
                "piper",
                "--model",
                str(model_path),
                "--length_scale",
                str(length_scale),
                "--output_file",
                str(out_path),
            ],
            input=text.encode("utf-8"),
            check=True,
            timeout=30,
        )
        return out_path.read_bytes()
    finally:
        if out_path.exists():
            out_path.unlink(missing_ok=True)
