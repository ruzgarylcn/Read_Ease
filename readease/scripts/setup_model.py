"""
ReadEase tek seferlik model ve Piper TTS kurulum betiği.
- RAM miktarını algılar ve uygun profil önerir.
- Hugging Face API'den beklenen SHA-256 (lfs.oid) bilgisini zorunlu olarak çeker ve doğrular.
- SHA-256 uyuşmazlığında dosyayı SİLER ve çıkış kodu 2 ile sonlanır.
- Model zaten models/ klasöründeyse yanındaki .sha256 dosyasıyla internetsiz doğrular (USB dağıtımı).
- --trust-local ile doğrulamasız yerel kullanıma yalnızca açık kullanıcı onayıyla izin verir.
- --with-piper ile tr_TR-dfki-medium (.onnx + .onnx.json) yerel Türkçe sesini indirir.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import urllib.request
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"

PROFILES = {
    "low": {
        "label": "Düşük Profil (4 GB RAM): Qwen2.5-1.5B-Instruct Q4_K_M",
        "repo": "Qwen/Qwen2.5-1.5B-Instruct-GGUF",
        "remote_filename": "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        "filename": "qwen2.5-1.5b-instruct-q4_k_m.gguf",
        "url": "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    },
    "default": {
        "label": "Varsayılan Profil (8 GB RAM): Qwen2.5-3B-Instruct Q4_K_M",
        "repo": "Qwen/Qwen2.5-3B-Instruct-GGUF",
        "remote_filename": "qwen2.5-3b-instruct-q4_k_m.gguf",
        "filename": "qwen2.5-3b-instruct-q4_k_m.gguf",
        "url": "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf",
    },
    "high": {
        "label": "Yüksek Profil (16 GB RAM): Meta-Llama-3.1-8B-Instruct Q4_K_M",
        "repo": "bartowski/Meta-Llama-3.1-8B-Instruct-GGUF",
        "remote_filename": "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
        "filename": "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
        "url": "https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
    },
    "turkish-gemma": {
        "label": "Türkçe Yüksek Profil (16 GB RAM): ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF",
        "repo": "ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF",
        "remote_filename": "Turkish-Gemma-9b-T1.Q4_K_M.gguf",
        "filename": "turkish-gemma-9b-t1-q4_k_m.gguf",
        "url": "https://huggingface.co/ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF/resolve/main/Turkish-Gemma-9b-T1.Q4_K_M.gguf",
    },
}

PIPER_FILES = [
    {
        "repo": "rhasspy/piper-voices",
        "remote_path": "tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx",
        "filename": "tr_TR-dfki-medium.onnx",
        "url": "https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx",
    },
    {
        "repo": "rhasspy/piper-voices",
        "remote_path": "tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx.json",
        "filename": "tr_TR-dfki-medium.onnx.json",
        "url": "https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx.json",
    },
]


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


def fetch_hf_expected_sha256(repo: str, remote_path: str) -> Optional[str]:
    """Hugging Face API ağacından dosyanın LFS SHA-256 (oid) değerini döndürür."""
    parent = "/".join(remote_path.split("/")[:-1])
    target_name = remote_path.split("/")[-1]
    api_url = f"https://huggingface.co/api/models/{repo}/tree/main"
    if parent:
        api_url = f"{api_url}/{parent}"
    try:
        req = urllib.request.Request(api_url, headers={"Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            entries = json.loads(resp.read().decode("utf-8"))
        if not isinstance(entries, list):
            return None
        for entry in entries:
            path_val = str(entry.get("path", ""))
            if path_val == remote_path or path_val.endswith(f"/{target_name}"):
                lfs = entry.get("lfs")
                if isinstance(lfs, dict) and lfs.get("oid"):
                    return str(lfs["oid"]).strip().lower()
    except Exception as exc:
        print(f"Uyarı: Hugging Face SHA-256 bilgisi alınamadı ({repo}): {exc}")
    return None


def read_sidecar_sha256(sha_file: Path) -> Optional[str]:
    if not sha_file.exists():
        return None
    text = sha_file.read_text(encoding="utf-8").strip()
    if not text:
        return None
    token = text.split()[0].strip().lower()
    return token if len(token) == 64 else None


def download_file(url: str, dest: Path) -> None:
    print(f"İndiriliyor: {url}")
    tmp = dest.with_suffix(dest.suffix + ".part")
    try:
        with urllib.request.urlopen(url) as resp, tmp.open("wb") as out:
            shutil.copyfileobj(resp, out)
        tmp.replace(dest)
    except Exception:
        if tmp.exists():
            tmp.unlink(missing_ok=True)
        raise


def verify_or_delete(dest: Path, sha_file: Path, expected: Optional[str], trust_local: bool) -> int:
    actual = compute_sha256(dest).lower()
    print(f"Hesaplanan SHA-256 ({dest.name}): {actual}")

    if not expected:
        if trust_local:
            print("UYARI: --trust-local etkin; beklenen SHA-256 olmadan yerel dosya kabul edildi.")
            sha_file.write_text(f"{actual}  {dest.name}\n", encoding="utf-8")
            return 0
        print(
            "HATA: Beklenen SHA-256 özeti bulunamadı. Doğrulamasız dosyayı kabul etmek istemiyorsanız "
            "--sha256 <özet> verin; güvendiğiniz USB dosyası için --trust-local bayrağını kullanın."
        )
        return 2

    if actual != expected.lower():
        print(f"HATA: SHA-256 eşleşmedi! Beklenen={expected}, Hesaplanan={actual}")
        print(f"Güvenlik nedeniyle bozuk dosya siliniyor: {dest}")
        dest.unlink(missing_ok=True)
        return 2

    sha_file.write_text(f"{actual}  {dest.name}\n", encoding="utf-8")
    print(f"Doğrulama başarılı ve kaydedildi: {sha_file}")
    return 0


def install_piper(trust_local: bool) -> int:
    print("\n--- Piper Türkçe TTS Kurulumu (tr_TR-dfki-medium) ---")
    for item in PIPER_FILES:
        dest = MODELS_DIR / item["filename"]
        sha_file = MODELS_DIR / f"{item['filename']}.sha256"
        expected = read_sidecar_sha256(sha_file)

        if not dest.exists():
            expected = fetch_hf_expected_sha256(item["repo"], item["remote_path"])
            try:
                download_file(item["url"], dest)
            except Exception as exc:
                print(f"HATA: Piper dosyası indirilemedi ({item['filename']}): {exc}")
                return 1
        elif not expected and not trust_local:
            expected = fetch_hf_expected_sha256(item["repo"], item["remote_path"])

        # .onnx.json küçük metin dosyasıdır ve HF API'de lfs.oid olmayabilir.
        if item["filename"].endswith(".json") and not expected:
            actual = compute_sha256(dest).lower()
            sha_file.write_text(f"{actual}  {dest.name}\n", encoding="utf-8")
            print(f"JSON yapılandırma dosyası kaydedildi: {dest.name} ({actual[:16]}...)")
            continue

        code = verify_or_delete(dest, sha_file, expected, trust_local)
        if code != 0:
            return code
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ReadEase yerel model ve Piper TTS kurulum aracı")
    parser.add_argument(
        "--profile",
        choices=list(PROFILES.keys()),
        default=None,
        help="Model profili (low, default, high, turkish-gemma)",
    )
    parser.add_argument("--sha256", default="", help="Beklenen SHA-256 özeti (USB/manuel doğrulama)")
    parser.add_argument(
        "--trust-local",
        action="store_true",
        help="İnternetsiz ortamda yan .sha256 dosyası yoksa yerel dosyayı kullanıcı onayıyla kabul et",
    )
    parser.add_argument(
        "--with-piper",
        action="store_true",
        help="Piper Türkçe ses modelini (tr_TR-dfki-medium.onnx ve .onnx.json) indir ve doğrula",
    )
    args = parser.parse_args()

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    selected = args.profile or suggest_profile()
    info = PROFILES[selected]
    dest = MODELS_DIR / info["filename"]
    sha_file = MODELS_DIR / f"{info['filename']}.sha256"

    print(f"Seçili profil: {info['label']}")

    expected = args.sha256.strip().lower() or None
    downloaded = False

    if dest.exists():
        print(f"Model zaten yerelde mevcut (internetsiz USB senaryosu): {dest}")
        if not expected:
            expected = read_sidecar_sha256(sha_file)
        if not expected and not args.trust_local:
            expected = fetch_hf_expected_sha256(info["repo"], info["remote_filename"])
    else:
        if not expected:
            expected = fetch_hf_expected_sha256(info["repo"], info["remote_filename"])
            if expected:
                print(f"Hugging Face beklenen SHA-256 alındı: {expected}")
        try:
            download_file(info["url"], dest)
            downloaded = True
        except Exception as exc:
            print(f"İndirme başarısız oldu: {exc}")
            print("USB ile dağıtım için GGUF ve .sha256 dosyalarını doğrudan models/ klasörüne kopyalayabilirsiniz.")
            return 1

    code = verify_or_delete(dest, sha_file, expected, trust_local=args.trust_local and not downloaded)
    if code != 0:
        return code

    if args.with_piper:
        piper_code = install_piper(trust_local=args.trust_local)
        if piper_code != 0:
            return piper_code

    return 0


if __name__ == "__main__":
    sys.exit(main())
