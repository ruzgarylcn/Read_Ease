"""
ReadEase tek seferlik font kurulum betiği.
OpenDyslexic, Lexend ve Atkinson Hyperlegible fontlarını OFL lisanslarıyla assets/fonts/ klasörüne indirir.
İndirilemezse Verdana/Arial sistem yedeği devreye girer.
"""

from __future__ import annotations

import shutil
import sys
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
FONTS_DIR = BASE_DIR / "assets" / "fonts"

FONT_ASSETS = [
    (
        "OpenDyslexic-Regular.woff2",
        "https://cdn.jsdelivr.net/npm/@fontsource/opendyslexic@5.0.15/files/opendyslexic-latin-400-normal.woff2",
    ),
    (
        "OpenDyslexic-Bold.woff2",
        "https://cdn.jsdelivr.net/npm/@fontsource/opendyslexic@5.0.15/files/opendyslexic-latin-700-normal.woff2",
    ),
    (
        "Lexend-Regular.woff2",
        "https://cdn.jsdelivr.net/npm/@fontsource/lexend@5.0.15/files/lexend-latin-ext-400-normal.woff2",
    ),
    (
        "AtkinsonHyperlegible-Regular.woff2",
        "https://cdn.jsdelivr.net/npm/@fontsource/atkinson-hyperlegible@5.0.15/files/atkinson-hyperlegible-latin-ext-400-normal.woff2",
    ),
]


def main() -> int:
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    failures = 0

    for filename, url in FONT_ASSETS:
        dest = FONTS_DIR / filename
        if dest.exists():
            print(f"Zaten mevcut: {dest}")
            continue
        try:
            print(f"İndiriliyor: {filename}")
            with urllib.request.urlopen(url, timeout=15) as resp, dest.open("wb") as out:
                shutil.copyfileobj(resp, out)
        except Exception as exc:
            failures += 1
            print(f"Uyarı: {filename} indirilemedi ({exc}). Sistem fallback (Verdana/Arial) kullanılacak.")

    license_note = FONTS_DIR / "LISANSLAR.txt"
    license_note.write_text(
        "OpenDyslexic, Lexend ve Atkinson Hyperlegible fontları SIL Open Font License (OFL) ile dağıtılır.\n"
        "Çalışma anında hiçbir harici font sunucusuna istek yapılmaz.\n",
        encoding="utf-8",
    )

    if failures:
        print(f"Tamamlandı ({failures} font indirilemedi, yerel sistem font yedeği hazır).")
    else:
        print("Tüm yerel fontlar assets/fonts/ klasörüne indirildi.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
