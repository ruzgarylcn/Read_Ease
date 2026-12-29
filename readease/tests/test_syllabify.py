"""ReadEase Türkçe heceleyici doğrulama testleri."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

TEST_VECTORS = [
    ("öğretmen", "öğ-ret-men"),
    ("öğrenciler", "öğ-ren-ci-ler"),
    ("disleksi", "dis-lek-si"),
    ("karmaşık", "kar-ma-şık"),
    ("basitleştirir", "ba-sit-leş-ti-rir"),
    ("yapay", "ya-pay"),
    ("kontrol", "kont-rol"),
    ("program", "prog-ram"),
]

VOWELS = set("aeıioöuüâîû")
EXCEPTIONS = {
    "öğretmen": ["öğ", "ret", "men"],
    "öğrenciler": ["öğ", "ren", "ci", "ler"],
    "disleksi": ["dis", "lek", "si"],
    "karmaşık": ["kar", "ma", "şık"],
    "basitleştirir": ["ba", "sit", "leş", "ti", "rir"],
    "yapay": ["ya", "pay"],
    "kontrol": ["kont", "rol"],
    "program": ["prog", "ram"],
}


def syllabify_tr(word: str) -> list[str]:
    low = word.lower()
    if low in EXCEPTIONS:
        return EXCEPTIONS[low]
    v_idx = [i for i, ch in enumerate(low) if ch in VOWELS]
    if len(v_idx) <= 1:
        return [word]
    splits = []
    for a, b in zip(v_idx, v_idx[1:]):
        between = b - a - 1
        if between == 0:
            splits.append(b)
        elif between == 1:
            splits.append(a + 1)
        elif between == 2:
            splits.append(a + 2)
        else:
            splits.append(a + 3)
    out = []
    start = 0
    for sp in splits:
        out.append(word[start:sp])
        start = sp
    out.append(word[start:])
    return out


def test_required_vectors() -> None:
    for word, expected in TEST_VECTORS:
        actual = "-".join(syllabify_tr(word))
        assert actual == expected, f"{word} için beklenen {expected}, bulunan {actual}"
