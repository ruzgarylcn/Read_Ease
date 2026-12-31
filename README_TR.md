# ReadEase — %100 Çevrimdışı, Gizlilik Odaklı Türkçe Okuma Asistanı

ReadEase, disleksi tanılı öğrencilerin (10–18 yaş) yoğun Türkçe metinleri **veriyi cihazdan asla çıkarmadan** okuyabilmesi, basılı metinleri kamerayla yerel olarak tarayabilmesi, sadeleştirebilmesi, çevrimdışı sözlükten kelime anlamı arayabilmesi ve okuma gelişimini ölçebilmesi için geliştirilmiştir.

Arayüz üç ana sekmeden oluşur: **Oku**, **Ölçüm** ve **Gizlilik**.

- **Çalışma anında sıfır ağ**: `fetch`/`XMLHttpRequest` koruyucusu yalnızca `localhost`, `127.0.0.1`, `::1` ve aynı köken isteklerine izin verir. Üretim CSP politikasında `script-src` içinde `'unsafe-inline'` bulunmaz; yerel WASM OCR için yalnızca `'wasm-unsafe-eval'` izinlidir.
- **Kamerayla Tara (Tamamen Yerel OCR)**: Tesseract.js WASM + `@tesseract.js-data/tur` dil verisi npm üzerinden gelir; `npm ci` sonrasında **tamamen internetsiz** çalışır. Görüntüler yalnızca cihazda işlenir, asla kaydedilmez veya dışarı gönderilmez; yalnızca çıkarılan metin **`Kamera Taraması`** / **`Görsel Taraması`** etiketiyle kitaplığa eklenir.
- **Çevrimdışı Türkçe Sözlük**: 61.037 maddelik yerel sözlük (`public/dict/tr-dict.json`, kaynak: `bilalozdemir/tr-word-list`, CC BY-SA 4.0) Service Worker tarafından önbelleğe alınır ve internet olmadan da çalışır.
- **Disleksi Font Kilidi**: Orijinal metin varsayılan olarak **Times New Roman** (Ayarlar'dan değiştirilebilir) ile açılır. Sadeleştirilmiş metin, kısa özet, kelime sözlüğü ve kamera düzenleme kutusu yüzeyleri `--re-reader-font` CSS değişkeniyle **her zaman OpenDyslexic** kullanır.
- **Dürüst motor rozeti**: Arayüz her zaman gerçekten çalışan katmanı gösterir: **`Kural motoru (önizleme)`** veya **`Yerel LLM bağlı · <model adı>`**.
- **Anlama Değerlendirmesi (Kâğıt Üzerinde)**: Uygulama içi quiz ve öğretmen/ebeveyn modu bu sürümde yoktur; pilot çalışmada anlama testi kâğıt üzerinde uygulanır ve sonuçlar **Oturumu Kaydet** penceresine isteğe bağlı olarak girilir.
- **Sesli Okuma (TTS)**: Yerel Türkçe ses sentezi motorlarının telaffuz doğallığı yeterli bulunmadığı için sesli okuma özelliği bu sürümden çıkarılmıştır (bkz. `readease/docs/SINIRLILIKLAR.md`).
- **Tek portta üretim modu**: Derlenen arayüz (`dist/`) doğrudan FastAPI sunucusu tarafından `http://127.0.0.1:8765` üzerinden sunulur.

## Hızlı Başlangıç (Sadece Arayüz / Kural Motoru + Yerel OCR)

```bash
npm ci
npm run copy-ocr-assets  # İsteğe bağlı: predev ve prebuild bunu otomatik çalıştırır
npm run dev              # Geliştirme: http://localhost:3000
npm run lint             # TypeScript kontrolü
npm test                 # TypeScript birim, D1 regex, OCR ön işleme, SSE ve CSV testleri
npm run build            # Üretim derlemesi (dist/) + SW precache
node scripts/verify-ocr-assets.mjs  # public/ocr/ dosya ve SHA-256 doğrulaması
```

## Tam Çevrimdışı Yerel LLM Kurulumu (Python + llama.cpp, GPU Gerekmez)

```bash
python3 -m venv readease/.venv
source readease/.venv/bin/activate  # Windows: readease\.venv\Scripts\activate
pip install -r readease/backend/requirements.txt

# Tek seferlik GGUF model kurulumu ve SHA-256 doğrulaması
python readease/scripts/setup_model.py --profile default

# Tek portta başlat (dist/ yoksa ve Node varsa otomatik derler)
./readease/scripts/start.sh   # Windows: readease\scripts\start.bat
```

Tarayıcıda **`http://127.0.0.1:8765`** adresini açın. Arayüz yerel backend'i sessizce algılar ve model yüklüyse otomatik olarak **`Yerel LLM bağlı · <model adı>`** rozetine geçer.

> **Lisans Uyarısı**: Varsayılan 8 GB RAM profilindeki `Qwen2.5-3B-Instruct` modeli **Qwen Research License** altındadır (ticari olmayan kullanım). Ticari kullanım gereksiniminiz varsa `--profile low` (`Qwen2.5-1.5B-Instruct`, Apache-2.0) profilini tercih edin. Ayrıntılar için `THIRD_PARTY_NOTICES.md` dosyasına bakın.

## Testler

```bash
npm test                                    # TS: heceleme, kural motoru, D1 regex, OCR, SSE, CSV
node scripts/verify-ocr-assets.mjs          # Yerel OCR varlık ve SHA-256 kontrolü
pytest readease/tests -q                    # Python: API, SSE, şema, CSV, parçalama
```

## Dokümantasyon
- `readease/docs/MIMARI.md` — Mimari, SSE akışı, okuma durum makinesi, oturum kaydı ve kamera OCR şeması
- `readease/docs/PILOT-PROTOKOLU.md` — 2 haftalık ölçülebilir pilot, kâğıt anlama testi ve 13 kolonlu CSV
- `readease/docs/SINIRLILIKLAR.md` — Bilinen kısıtlar, TTS kararı, OCR basılı metin sınırı ve performans hedefleri
- `readease/docs/DEMO-SENARYOSU.md` — Uçak modu kamera OCR, oturum kaydı ve tek portta üretim demosu
- `readease/docs/VELI-ONAM-FORMU.md` — Veli onam formu şablonu
- `public/dict/README.md` — Çevrimdışı Türkçe sözlük kaynağı ve lisansı

## Tek Dosya Demo (`readease/index.html`)

`readease/index.html`, kurulum gerektirmeyen tanıtım amaçlı tek dosyalı çevrimdışı kopyadır. **OpenDyslexic** fontu gömülü değildir ve yerel OCR / LLM / çevrimdışı sözlük / ölçüm kaydı içermez; gerçek pilot ve kullanım için kök dizindeki ana uygulamayı kullanın.
