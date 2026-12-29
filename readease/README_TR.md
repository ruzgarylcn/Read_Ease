# ReadEase — Çevrimdışı, Gizlilik Odaklı Türkçe Okuma Asistanı

ReadEase, disleksi tanılı öğrencilerin (10–18 yaş) karmaşık Türkçe metinleri daha rahat okuyabilmesi için geliştirilmiş, çalışma anında **sıfır ağ** ile çalışan yerel bir okuma asistanıdır.

## Özellikler (v1)
- **F1 Metin Girişi**: Metin yapıştırma, `.txt` / `.pdf` yükleme (yerel `pdf.js`, taranmış PDF uyarısı) ve 3 özgün Türkçe örnek metin.
- **F2 Disleksi Okuma Görünümü**: OpenDyslexic (varsayılan), Lexend, Atkinson Hyperlegible ve sistem yedek fontları; Krem (varsayılan), Açık Mavi, Mint ve Koyu temalar; Türkçe hece renklendirme; fare ve ok tuşlarıyla hareket eden okuma cetveli; odak modu.
- **F3 Sadeleştirme**: Hafif / Orta / Güçlü 3 seviye, yan yana cümle hizalı karşılaştırma, ilerleme çubuğu, iptal butonu ve korunan terimler sözlüğü.
- **F4 Özet ve Sesli Özet**: 3–5 kısa olgusal cümle ve sesli okuma.
- **F5 Gizlilik Öncelikli TTS**: Yalnızca `voice.localService === true` Türkçe sesler; bulut sesleri kesinlikle engellenir. Yerel ses yoksa masaüstü kurulumda Piper TTS (`tr_TR-dfki-medium`) devreye girer.
- **F6 Kelime Sözlüğü**: Tıklanan kelimenin bağlama göre çocuk dilinde tanımı, örnek cümlesi ve `Dinle` butonu (`Esc` ile kapanır).
- **F7 Anlama Quizi**: Ön Test / Son Test modlarında 4 şıklı 5 soru, yerel skorlama ve açıklama.
- **F8 Ölçüm Paneli**: Aktif okuma süresi (sekme kaybı veya 30 sn hareketsizlikte duraklar), WPM, quiz doğruluğu, memnuniyet (1–5) ve anonim CSV dışa aktarımı.
- **F9 Öğretmen / Ebeveyn Modu**: PIN korumalı (varsayılan `1234`, değiştirilebilir), seviye kilidi, metin paketi ekleme ve öğrenci kodu filtreli raporlar.
- **F10 Gizlilik Paneli**: Canlı `Dış ağ isteği: 0` sayacı, aktif motor bilgisi, model SHA-256 ve onaylı `Tüm Verileri Sil`.

## Yerel Kurulum (Python + llama.cpp, 8 GB RAM / GPU Gerekmez)

```bash
cd readease
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

# Tek seferlik model kurulumu (USB'den models/ klasörüne kopyalandıysa internetsiz çalışır)
python scripts/setup_model.py --profile default

# İsteğe bağlı: yerel fontları assets/fonts/ klasörüne indir
python scripts/setup_assets.py

# Tek komutla başlat (127.0.0.1:8765)
./scripts/start.sh   # Windows: scripts\start.bat
```

## Model Profilleri
- **Düşük (4 GB RAM)**: `Qwen2.5-1.5B-Instruct` Q4_K_M
- **Varsayılan (8 GB RAM)**: `Qwen2.5-3B-Instruct` Q4_K_M
- **Yüksek (16 GB RAM)**: `ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF` veya `Meta-Llama-3.1-8B-Instruct` Q4_K_M

> Not: `Phi-3-mini` modelinin Türkçesi zayıf olduğundan varsayılan seçilmez; yalnızca `backend/engine/onnx_stub.py` içinde ONNX adapter örneği olarak anılır.

## ONNX Runtime GenAI veya Ollama Nasıl Eklenir?
`backend/engine/base.py` içindeki `Engine` arayüzünü uygulayan `OnnxGenAiEngineAdapter` ve `OllamaLocalEngineAdapter` sınıfları `backend/engine/onnx_stub.py` dosyasında hazırdır. `backend/app.py` içinde `engine = ...` satırını seçtiğiniz adapter ile değiştirmeniz yeterlidir.

## Testleri Çalıştırma
```bash
# Python testleri
pytest readease/tests/

# TypeScript doğrulama testleri
npx tsx readease/tests/syllabify.test.ts
npx tsx readease/tests/quiz.test.ts
```

## Belgeler
- `docs/MIMARI.md`
- `docs/PILOT-PROTOKOLU.md`
- `docs/VELI-ONAM-FORMU.md`
- `docs/SINIRLILIKLAR.md`
- `docs/DEMO-SENARYOSU.md`
