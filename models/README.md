# Yerel Model Klasörü (USB / Çevrimdışı Dağıtım)

ReadEase'in çalışma anında internet bağlantısı gerektirmemesi için GGUF dil modelleri ve isteğe bağlı Piper TTS ses dosyaları git deposuna dahil edilmez; bu klasöre (veya `readease/models/` klasörüne) kopyalanır.

> Not: ReadEase backend'i varsayılan olarak `readease/models/` klasörünü tarar. Kök dizindeki `models/` klasörüne kopyaladıysanız `READEASE_MODEL_PATH` ortam değişkeniyle yolunu belirtebilirsiniz.

## Önerilen Modeller
- **4 GB RAM (low)**: `qwen2.5-1.5b-instruct-q4_k_m.gguf` (Apache-2.0)
- **8 GB RAM (default)**: `qwen2.5-3b-instruct-q4_k_m.gguf` (Qwen Research License — ticari olmayan kullanım notu için `THIRD_PARTY_NOTICES.md` dosyasına bakın)
- **16 GB RAM (high)**: `Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf` (Meta Llama 3.1 Community License)
- **16 GB RAM Türkçe (turkish-gemma)**: `turkish-gemma-9b-t1-q4_k_m.gguf` (Gemma Terms of Use)

## İsteğe Bağlı Yerel Türkçe TTS (Piper)
- `tr_TR-dfki-medium.onnx`
- `tr_TR-dfki-medium.onnx.json`

## USB ile Doğrulamalı Kurulum
1. `.gguf` ve yanındaki `.sha256` dosyasını `readease/models/` klasörüne kopyalayın.
2. İnternetsiz doğrulamak için:
   ```bash
   python readease/scripts/setup_model.py --profile default
   ```
3. Yan `.sha256` dosyanız yoksa ve kaynağa kesinlikle güveniyorsanız:
   ```bash
   python readease/scripts/setup_model.py --profile default --trust-local
   ```
