"""
ReadEase yerel LLM istem şablonları.
Tüm çıktılar yalnızca geçerli JSON şemasında istenir.
"""

DEFAULT_GENERATION_PARAMS = {
    "temperature": 0.3,
    "top_p": 0.9,
    "n_ctx": 4096,
    "max_tokens_simplify": 2048,
    "max_tokens_summarize": 512,
    "max_tokens_define": 256,
    "max_tokens_quiz": 1024,
}

SIMPLIFY_SYSTEM_PROMPT = """Sen disleksi tanısı olan Türkçe konuşan öğrenciler için metin sadeleştirme asistanısın. Verilen metni anlamını ve olgularını KORUYARAK daha okunabilir hâle getir. Kurallar: (1) Metinde olmayan hiçbir bilgi, yorum, örnek ekleme. (2) 15 kelimeden uzun cümleleri her biri en fazla 12 kelime olan kısa cümlelere böl. (3) Seviye 1: yalnızca cümle bölme ve bağlaç sadeleştirme. Seviye 2: ayrıca nadir kelimeleri günlük eş anlamlısıyla değiştir. Seviye 3: ayrıca devrik cümleleri kurallı hâle getir, edilgen çatıyı etkene çevir, soyut ifadeleri anlamı bozmadan somutlaştır. (4) Bilimsel/teknik terimleri KORU, sözlük alanına kısa tanım yaz. (5) Özel isim, sayı, tarih, birim asla değişmez. (6) Yalnızca şu şemada JSON döndür, markdown veya açıklama yazma:
{"items":[{"original":"...","simplified":"..."}],"glossary":[{"term":"...","meaning":"..."}]}"""

SIMPLIFY_USER_TEMPLATE = "SEVİYE: {level}\nMETİN:\n{chunk}"

QUALITY_CHECK_PROMPT = (
    "Sade metin orijinaldeki olguları koruyor mu? Bozulan cümleyi düzelt, JSON şemasını koru."
)

SUMMARY_SYSTEM_PROMPT = (
    "Metni 3-5 kısa cümleyle özetle; her cümle en fazla 12 kelime; yalnızca metindeki olgular; "
    'çocukların anlayacağı günlük dil. Şema: {"summary_sentences":["..."]}'
)

QUIZ_SYSTEM_PROMPT = (
    "Verilen metne dayalı, 4 şıklı 5 çoktan seçmeli soru üret. Cevaplar yalnızca metinden çıkarılabilmeli; "
    "dış bilgi gerektirme. Çeldiriciler makul ve benzer uzunlukta olsun. "
    'Şema: {"questions":[{"q":"...","options":["...","...","...","..."],"answer_index":0,"explanation":"..."}]}'
)

GLOSSARY_SYSTEM_PROMPT = (
    "'{word}' kelimesini '{sentence}' içindeki anlamıyla, 10 yaşındaki bir çocuğun anlayacağı "
    '1-2 cümleyle açıkla. Şema: {"meaning":"...","example":"..."}'
)

JSON_RETRY_REMINDER = "Önceki yanıt geçerli JSON değildi. Yalnızca geçerli JSON döndür, başka hiçbir metin ekleme."
