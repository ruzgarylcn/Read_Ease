# ReadEase Mimarisi

ReadEase, disleksi tanılı öğrencilerin okuma verisini cihazdan asla çıkarmadan çalışan yerel öncelikli bir okuma asistanıdır.

## 1. Katmanlar

1. **İstemci (React + TypeScript + Vite + Tailwind CSS + zustand + PWA)**:
   - Uygulama başlangıcında `window.fetch` ve `XMLHttpRequest` sarmalanır; yalnızca aynı köken, `localhost` ve `127.0.0.1` isteklerine izin verilir.
   - Content Security Policy (CSP) dış alan adlarına yapılan tüm bağlantıları tarayıcı düzeyinde engeller.
   - OpenDyslexic, Lexend ve Atkinson Hyperlegible fontları yerel olarak paketlenir; harici CDN yoktur.
   - PDF metin çıkarımı `pdfjs-dist` ve yerel worker ile yapılır.

2. **Çıkarım Soyutlaması (`backend/engine/`)**:
   - `Engine`: Ortak soyut temel sınıf (`is_ready`, `load`, `generate`, `stream_generate`, `cancel`).
   - `LlamaCppEngine`: `llama-cpp-python` ile GGUF çıkarımı (`mmap=True`, `n_ctx=4096`, `n_gpu_layers=0`, lazy-load, açılışta warm-up, iptal edilebilir üretim).
   - `OnnxGenAiEngineAdapter`: ONNX Runtime GenAI için arayüz seviyesinde iskelet (eklemek için `onnxruntime-genai` kurulup `load/generate/stream_generate` metotları bağlanır).
   - `OllamaLocalEngineAdapter`: Yalnızca `127.0.0.1` adresindeki yerel Ollama servisine bağlanabilen adapter.

3. **Önizleme / Fallback Katmanı (`src/lib/ruleEngine.ts`)**:
   - Yerel LLM sunucusu bağlı olmadığında devreye giren deterministik Türkçe kural motorudur.
   - Arayüzde her zaman dürüstçe **"Kural motoru (önizleme)"** etiketiyle gösterilir; LLM çıktısı gibi sunulmaz.

4. **Gizlilik Öncelikli Seslendirme (TTS)**:
   - Web Speech API'de yalnızca `voice.localService === true` ve bulut adı içermeyen Türkçe sesler listelenir.
   - Yerel Türkçe ses yoksa bulut sesi kesinlikle çağrılmaz; masaüstü kurulumda `/api/tts` (Piper `tr_TR-dfki-medium`) WAV yedeği kullanılır.

5. **Yerel Depolama**:
   - Web önizlemesinde `localStorage`, masaüstü FastAPI kurulumunda SQLite (`readease.db`).
   - Tek tuşla tüm kullanıcı verisi kalıcı olarak silinebilir.
