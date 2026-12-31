# Üçüncü Taraf Bildirimleri ve Model Lisansları

ReadEase kaynak kodu MIT lisansı altındadır (`LICENSE`). Aşağıdaki açık kaynak kütüphaneler, fontlar, sözlük verisi ve isteğe bağlı yerel yapay zekâ modelleri kendi lisans koşullarına tabidir.

## 1. İsteğe Bağlı Yerel Dil Modelleri (Depoya Dahil Değildir)

Modeller `readease/scripts/setup_model.py` ile tek seferlik kurulur veya USB ile `readease/models/` klasörüne kopyalanır.

| Profil | Model | Lisans | Önemli Not |
| --- | --- | --- | --- |
| `low` (4 GB RAM) | `Qwen/Qwen2.5-1.5B-Instruct-GGUF` (Q4_K_M) | Apache-2.0 | Ticari ve eğitim amaçlı kullanıma uygundur. |
| `default` (8 GB RAM) | `Qwen/Qwen2.5-3B-Instruct-GGUF` (Q4_K_M) | **Qwen Research License Agreement** | **Ticari olmayan araştırma/değerlendirme amaçlıdır.** Ticari dağıtım planlıyorsanız `low` (1.5B, Apache-2.0) veya uygun lisanslı başka bir model kullanın. |
| `high` (16 GB RAM) | `bartowski/Meta-Llama-3.1-8B-Instruct-GGUF` (Q4_K_M) | Meta Llama 3.1 Community License | Meta kullanım ve atıf koşullarına tabidir ("Built with Llama"). |
| `turkish-gemma` (16 GB RAM) | `ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF` (Q4_K_M) | Gemma Terms of Use | Google Gemma kullanım koşullarına tabidir. |

## 2. Yerel Paketlenen Fontlar

- **OpenDyslexic** (`@fontsource/opendyslexic`): Bitstream Vera / SIL OFL uyumlu açık lisans.
- **Lexend** (`@fontsource/lexend`): SIL Open Font License 1.1 (OFL-1.1).
- **Atkinson Hyperlegible** (`@fontsource/atkinson-hyperlegible`): SIL Open Font License 1.1 (OFL-1.1).

## 3. Temel Yazılım Kütüphaneleri

- **React / React DOM**: MIT
- **Vite / vite-plugin-pwa**: MIT
- **Tailwind CSS**: MIT
- **Zustand**: MIT
- **lucide-react**: ISC
- **pdfjs-dist (Mozilla PDF.js)**: Apache-2.0
- **tesseract.js**: Apache-2.0
- **tesseract.js-core**: Apache-2.0
- **@tesseract.js-data/tur (tessdata_fast)**: Apache-2.0
- **FastAPI / Pydantic / Uvicorn / httpx / pytest**: MIT / BSD-3-Clause
- **llama-cpp-python**: MIT
- **psutil**: BSD-3-Clause

## 4. Çevrimdışı Türkçe Sözlük Verisi

- **`bilalozdemir/tr-word-list`** (`public/dict/tr-dict.json`, 61.037 tek kelimelik Türkçe madde ve tanım): **CC BY-SA 4.0** lisansı (`https://github.com/bilalozdemir/tr-word-list`; yukarı akış kaynaklar: TDK `sozluk.gov.tr` ve Wiktionary-TR). Uygulama çalışma anında yalnızca yerel `/dict/tr-dict.json` dosyasını okur; dış ağ isteği yapmaz.

> Not: Sesli okuma (TTS) özelliği bu sürümden çıkarıldığı için eSpeak-NG WASM, `onnxruntime-web`, Piper `tr_TR-dfki-medium`, Piper `Cem` ve `piper-tts` bağımlılıkları projede yer almamaktadır.
>
> Bu belge bilgilendirme amaçlıdır; kurumsal veya ticari dağıtımdan önce her modelin ve paketin güncel resmi lisans metnini doğrudan kendi deposundan kontrol edin.
