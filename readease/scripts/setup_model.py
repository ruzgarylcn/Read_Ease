"""
ReadEase tek seferlik model kurulum betiği.
- RAM miktarını algılar ve uygun profil önerir.
- Model zaten models/ klasöründeyse internetsiz çalışır (USB dağıtım senaryosu).
- İndirilen dosyayı SHA-256 ile doğrular.
"""

from __future__ import annotations

import argparse
import hashlib
import shutil
import sys
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"

PROFILES = {
    "low": {
        "label": "Düşük Profil (4 GB RAM): Qwen2.5-1.5B-Instruct Q4_K_M",
        "filename": "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        "url": "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    },
    "default": {
        "label": "Varsayılan Profil (8 GB RAM): Qwen2.5-3B-Instruct Q4_K_M",
        "filename": "qwen2.5-3b-instruct-q4_k_m.gguf",
        "url": "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
    },
    "high": {
        "label": "Yüksek Profil (16 GB RAM): Meta-Llama-3.1-8B-Instruct Q4_K_M",
        "filename": "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
        "url": "https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
    },
    "turkish-gemma": {
        "label": "Türkçe Yüksek Profil (16 GB RAM): ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF",
        "filename": "turkish-gemma-9b-t1-q4_k_m.gguf",
        "url": "https://huggingface.co/ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF/resolve/main/Turkish-Gemma-9b-T1.Q4_K_M.gguf",
    },
}


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def suggest_profile() -> str:
    try:
        import psutil  # type: ignore

        gb = psutil.virtual_memory().total / (1024 ** 3)
        if gb <= 5.5:
            return "low"
        if gb >= 14.0:
            return "high"
    except Exception:
        pass
    return "default"


def download_file(url: str, dest: Path) -> None:
    print(f"İndiriliyor: {url}")
    with urllib.request.urlopen(url) as resp, dest.open("wb") as out:
        shutil.copyfileobj(resp, out)


def main() -> int:
    parser = argparse.ArgumentParser(description="ReadEase yerel model kurulum aracı")
    parser.add_argument(
        "--profile",
        choices=list(PROFILES.keys()),
        default=None,
        help="Model profili (low, default, high, turkish-gemma)",
    )
    parser.add_argument("--sha256", default="", help="Beklenen SHA-256 özeti (isteğe bağlı)")
    args = parser.parse_args()

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    selected = args.profile or suggest_profile()
    info = PROFILES[selected]
    dest = MODELS_DIR / info["filename"]
    sha_file = MODELS_DIR / f"{info['filename']}.sha256"

    print(f"Seçili profil: {info['label']}")

    if dest.exists():
        print(f"Model zaten yerelde mevcut (internetsiz kurulum): {dest}")
    else:
        try:
            download_file(info["url"], dest)
        except Exception as exc:
            print(f"İndirme başarısız oldu: {exc}")
            print("USB ile dağıtım için GGUF dosyasını doğrudan models/ klasörüne kopyalayabilirsiniz.")
            return 1

    actual_sha = compute_sha256(dest)
    print(f"SHA-256: {actual_sha}")

    expected = args.sha256.strip().lower()
    if expected and actual_sha.lower() != expected:
        print("HATA: SHA-256 özeti eşleşmedi! Dosya bozulmuş olabilir.")
        return 2

    sha_file.write_text(f"{actual_sha}  {dest.name}\n", encoding="utf-8")
    print(f"Doğrulama kaydedildi: {sha_file}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
