"""Piper TTS (tr_TR-dfki-medium) yerel WAV sentezi fallback servisi."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_PIPER_MODEL = MODELS_DIR / "tr_TR-dfki-medium.onnx"


def is_piper_available(model_path: Path = DEFAULT_PIPER_MODEL) -> bool:
    """Piper çalıştırılabilir dosyası ve Türkçe ses modeli yerelde mevcut mu kontrol eder."""
    return shutil.which("piper") is not None and model_path.exists()


def synthesize_wav(text: str, rate: float = 1.0, model_path: Path = DEFAULT_PIPER_MODEL) -> bytes:
    """
    Metni tamamen yerel Piper TTS ile WAV baytlarına dönüştürür.
    Bulut servisi kullanılmaz.
    """
    if not is_piper_available(model_path):
        raise RuntimeError(
            "Yerel Piper TTS veya tr_TR-dfki-medium modeli bulunamadı. "
            "scripts/setup_model.py ile ses modelini kurun."
        )

    # Piper length_scale düşükse hızlı, yüksekse yavaş okur
    length_scale = round(max(0.65, min(1.65, 1.0 / max(0.6, min(1.4, rate)))), 2)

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
