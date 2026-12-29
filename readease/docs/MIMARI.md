# ReadEase Mimarisi

ReadEase, disleksi tanılı öğrencilerin okuma verisini cihazdan asla çıkarmadan çalışan yerel öncelikli bir okuma asistanıdır.

## 1. Katmanlar

1. **İstemci (React 19 + TypeScript + Vite + Tailwind CSS + Zustand + PWA)**:
   - Uygulama başlangıcında `window.fetch` ve `XMLHttpRequest` sarmalanır; yalnızca aynı köken, `localhost`, `127.0.0.1` ve `::1` isteklerine izin verilir.
   - Üretim derlemesinde (`vite.config.ts` → `strict-prod-csp`) `script-src` içinden `'unsafe-inline'` kaldırılır (`style-src` korunur).
   - OpenDyslexic, Lexend ve Atkinson Hyperlegible fontları yerel olarak paketlenir; harici CDN yoktur.
   - PDF metin çıkarımı `pdfjs-dist` ve yerel worker ile yapılır.

2. **Tek Portta Üretim Sunumu (FastAPI `127.0.0.1:8765`)**:
   - Backend kök dizindeki `dist/` klasörünü (veya `READEASE_FRONTEND_DIST` ortam değişkenindeki yolu) doğrudan aynı porttan sunar.
   - İstemci açılışta `GET /api/health` uç noktasını 1.8 sn zaman aşımıyla sessizce yoklar; model hazırsa otomatik olarak `Yerel LLM bağlı · <model>` moduna geçer.

3. **Çıkarım Soyutlaması (`backend/engine/`)**:
   - `Engine`: Ortak soyut temel sınıf (`is_ready`, `load`, `generate`, `stream_generate`, `cancel`).
   - `LlamaCppEngine`: `llama-cpp-python` ile GGUF çıkarımı (`mmap=True`, `n_ctx=4096`, `n_gpu_layers=0`, `READEASE_THREADS` → fiziksel çekirdek, `threading.Lock` koruması). `generate()` doğrudan `stream_generate()` üzerinden çalışır; böylece `/api/cancel` her iki yolu da durdurur.
   - `OnnxGenAiEngineAdapter` & `OllamaLocalEngineAdapter`: İskelet ve yerel alternatif adapter örnekleri (`backend/engine/onnx_stub.py`).

4. **Önizleme / Fallback Katmanı (`src/lib/ruleEngine.ts`)**:
   - Yerel LLM bağlı olmadığında devreye giren deterministik Türkçe kural motorudur; arayüzde **`Kural motoru (önizleme)`** olarak etiketlenir.
   - LLM isteği başarısız olduğunda sessizce kural motoruna düşülmez; kullanıcıya açık hata ve **"Kural motoruyla dene"** düğmesi sunulur.

5. **Gizlilik Öncelikli Seslendirme (TTS)**:
   - Web Speech API'de yalnızca `voice.localService === true` ve bulut adı içermeyen Türkçe sesler listelenir.
   - Masaüstünde `/api/tts` (Piper `tr_TR-dfki-medium`) önce Python `piper-tts` API'sini, ardından `piper` CLI subprocess'ini kullanır. İstemci bir sonraki cümleyi önceden önbelleğe alır (`prefetch`).

6. **Yerel Depolama ve Aynalama**:
   - Tarayıcıda `localStorage`, bağlıysa yerel SQLite (`readease.db`). Oturum kaydedildiğinde SQLite'a aynalanır; **"Tüm Verileri Sil"** `localStorage`, önbellekler ve SQLite verilerini birlikte temizler.

## 2. SSE Sadeleştirme Akış Diyagramı (`POST /api/simplify/stream`)

```text
İstemci (fetch + ReadableStream)              FastAPI (127.0.0.1:8765)            LlamaCppEngine
─────────────────────────────────             ─────────────────────────           ──────────────
POST /api/simplify/stream  ─────────────────► Metni 400-600 kelimelik
  {text, level, quality_mode}                   parçalara böl
                                              for idx, chunk in chunks:
◄── data: {"type":"chunk_start",...}\n\n ────   yield chunk_start
                                                generate(chunk) ────────────────► Lock + token üret
                                                (quality_mode: JSON taslak koru)
◄── data: {"type":"items",...}\n\n ──────────   yield items
◄── data: {"type":"glossary",...}\n\n ───────   yield glossary (varsa)
◄── data: {"type":"done",...}\n\n ─────────── yield done (model_name, warnings)

[İptal edilirse]
POST /api/cancel ───────────────────────────► engine.cancel() ──────────────────► cancel_event.set()
```

## 3. Okuma Süresi Ölçüm Durum Makinesi

```text
   [idle] ──("Okumayı Başlat")──► [reading] ──("Okumayı Bitir")──► [finished]
     ▲                                │  ▲                             │
     │                                │  │                             │
     │                 (sekme gizli / │  │ (Oku sekmesi açık,          │
     │                  ayarlar açık /│  │  etkileşim < 30 sn,         │
     │                  TTS oynuyor / │  │  TTS kapalı)                │
     │                  30 sn boşta)  ▼  │                             │
     │                            [duraklatıldı]                       │
     │                                                                 │
     └────────────────────(metin değişti / "Yeniden Ölç")──────────────┘

Kayıt sırasında:
  finished  → olcum_tamam = 1  (kilitli completedReadingSeconds kullanılır)
  diğerleri → olcum_tamam = 0  (Quiz panelinde kalıcı uyarı gösterilir)
```
