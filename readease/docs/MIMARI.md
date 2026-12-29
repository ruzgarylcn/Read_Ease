# ReadEase Mimarisi

ReadEase, disleksi tanılı öğrencilerin okuma verisini cihazdan asla çıkarmadan çalışan yerel öncelikli bir okuma asistanıdır.

## 1. Katmanlar

1. **İstemci (React 19 + TypeScript + Vite + Tailwind CSS + Zustand + PWA)**:
   - Uygulama başlangıcında `window.fetch` ve `XMLHttpRequest` sarmalanır (`Object.defineProperty` ile getter-only korumalı); yalnızca aynı köken, `localhost`, `127.0.0.1` ve `::1` isteklerine izin verilir.
   - Üretim derlemesinde (`vite.config.ts` → `strict-prod-csp`) `script-src` içinden `'unsafe-inline'` kaldırılır (`style-src` korunur).
   - Yerel Tesseract.js WASM çekirdeğinin derlenebilmesi için `script-src` içinde yalnızca `'wasm-unsafe-eval'` izinlidir; bu yönerge genel `eval()` veya harici betik yürütmeyi **açmaz**.
   - OpenDyslexic, Lexend ve Atkinson Hyperlegible fontları yerel olarak paketlenir; `--re-reader-font` CSS değişkeni okuma alanı, sadeleştirme, özet, sözlük ve quiz şıklarında ortak kullanılır.
   - PDF metin çıkarımı `pdfjs-dist` ve yerel worker ile yapılır.

2. **Tek Portta Üretim Sunumu (FastAPI `127.0.0.1:8765`)**:
   - Backend kök dizindeki `dist/` klasörünü (veya `READEASE_FRONTEND_DIST` ortam değişkenindeki yolu) doğrudan aynı porttan sunar.
   - İstemci açılışta `GET /api/health` uç noktasını 1.8 sn zaman aşımıyla sessizce yoklar; model hazırsa otomatik olarak `Yerel LLM bağlı · <model>` moduna geçer.

3. **Çıkarım Soyutlaması (`backend/engine/`)**:
   - `Engine`: Ortak soyut temel sınıf (`is_ready`, `load`, `generate`, `stream_generate`, `cancel`).
   - `LlamaCppEngine`: `llama-cpp-python` ile GGUF çıkarımı (`mmap=True`, `n_ctx=4096`, `n_gpu_layers=0`, `READEASE_THREADS` → fiziksel çekirdek, `threading.Lock` koruması).

4. **Önizleme / Fallback Katmanı (`src/lib/ruleEngine.ts`)**:
   - `String.raw` tabanlı Unicode-güvenli Türkçe kelime sınırı (`\p{L}\p{N}`) ve kaçış (`escapeRegex`) ile çalışır; arayüzde **`Kural motoru (önizleme)`** olarak etiketlenir.
   - LLM isteği başarısız olduğunda sessizce kural motoruna düşülmez; kullanıcıya açık hata ve **"Kural motoruyla dene"** düğmesi sunulur.

5. **Gizlilik Öncelikli Seslendirme (TTS)**:
   - Web Speech API'de yalnızca `voice.localService === true` ve bulut adı içermeyen Türkçe sesler listelenir.
   - Okuma alanı, kısa özet ve kelime sözlüğü (`speakTextWithFallback`) yerel ses yoksa `/api/tts` (Piper `tr_TR-dfki-medium`) WAV yedeğini kullanır.

6. **Tamamen Yerel Kamera OCR (`src/lib/ocr.ts` + `src/components/CameraCapture.tsx`)**:
   - `scripts/copy-ocr-assets.mjs`, `worker.min.js`, `tesseract-core*.wasm(.js)` ve `tur.traineddata.gz` (`4.0.0_best_int`) dosyalarını `npm` paketlerinden `public/ocr/` içine kopyalar ve `manifest.json` üretir.
   - Workbox precache `wasm` ve `gz` dosyalarını (20 MB sınırıyla) çevrimdışı önbelleğe alır.

## 2. Kamera → Yerel OCR → Kitaplık Akış Şeması

```text
[Kamerayla Tara]
   │
   ├─► (isSecureContext / izin / kamera yok) ─► [Görsel Dosyası Yükle (.jpg/.png/.webp)]
   │
   ▼
[getUserMedia (canlı)] ─► ("Fotoğraf Çek") ─► preprocessToCanvas (max 1600px,
                                               grayscale → contrastStretch → Otsu)
                                                        │
                                                        ▼
                                            [Önizleme + "Metni Oku"]
                                                        │
                                                        ▼
                                            [Tesseract.js WASM Worker (OEM.LSTM_ONLY,
                                             /ocr/worker.min.js + /ocr/core + /ocr/lang)]
                                                        │
                                                        ▼
                                            [Düzenle + Güven Rozeti (%80 / %60)]
                                                        │
                                                        ▼ ("Okuma Alanına Aç")
                                            Kitaplığa YALNIZCA METİN eklenir
                                            (source: 'kamera' | 'gorsel')
                                            Tüm video track'ler durdurulur,
                                            objectURL'ler revoke edilir, görüntü saklanmaz.
```

## 3. SSE Sadeleştirme Akış Diyagramı (`POST /api/simplify/stream`)

```text
İstemci (fetch + ReadableStream)              FastAPI (127.0.0.1:8765)            LlamaCppEngine
─────────────────────────────────             ─────────────────────────           ──────────────
POST /api/simplify/stream  ─────────────────► Metni 400-600 kelimelik
  {text, level, quality_mode}                   parçalara böl
◄── data: {"type":"chunk_start",...}\n\n ────   yield chunk_start
                                                generate(chunk) ────────────────► Lock + token üret
◄── data: {"type":"items",...}\n\n ──────────   yield items
◄── data: {"type":"glossary",...}\n\n ───────   yield glossary (varsa)
◄── data: {"type":"done",...}\n\n ─────────── yield done (model_name, warnings)
```

## 4. Okuma Süresi Ölçüm Durum Makinesi

```text
   [idle] ──("Okumayı Başlat")──► [reading] ──("Okumayı Bitir")──► [finished]
     ▲                                │  ▲                             │
     │             (sekme gizli / ayarlar / TTS oynuyor / 30 sn boşta) │
     │                                ▼  │                             │
     │                            [duraklatıldı]                       │
     └────────────────────(metin değişti / "Yeniden Ölç")──────────────┘

Not: OCR tarama süresi okuma sayacına dahil edilmez (readingState = 'idle' kalır).
```
