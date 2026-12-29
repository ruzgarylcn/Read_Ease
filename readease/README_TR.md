# ReadEase — Çevrimdışı, Gizlilik Odaklı Türkçe Okuma Asistanı (Python Backend)

ReadEase, disleksi tanılı öğrencilerin (10–18 yaş) karmaşık Türkçe metinleri daha rahat okuyabilmesi için geliştirilmiş, çalışma anında **sıfır ağ** ile çalışan yerel bir okuma asistanıdır.

## İterasyon 2 Özellikleri
- **F1 Metin Girişi**: Metin yapıştırma, `.txt` / `.pdf` yükleme (yerel `pdf.js`, taranmış PDF uyarısı) ve 3 özgün Türkçe örnek metin.
- **F2 Disleksi Okuma Görünümü**: OpenDyslexic (varsayılan), Lexend, Atkinson Hyperlegible; Krem (varsayılan), Açık Mavi, Mint, Koyu temalar; Türkçe hece renklendirme; fare ve klavye oklarıyla okuma cetveli; paragraf bütünlüğü; odak modu.
- **F3 Sadeleştirme (SSE Akışlı)**: Hafif / Orta / Güçlü 3 seviye, `POST /api/simplify/stream` SSE akışı, `POST /api/cancel` ile durdurma, kalite modunda geçerli JSON taslağını koruma, korunan terimler sözlüğü ve dürüst motor rozeti.
- **F4 Özet ve Sesli Özet**: 3–5 kısa olgusal cümle ve yerel sesle okuma.
- **F5 Gizlilik Öncelikli TTS**: Yalnızca `voice.localService === true` Türkçe sesler; yedek olarak Piper TTS (`tr_TR-dfki-medium`, önce Python `piper-tts` API sonra CLI) ve 1 cümle ileri önbellekleme.
- **F6 Kelime Sözlüğü**: Klavye destekli (`Enter`/`Space`, `←/→`, `Esc`, araç çubuğunda `Sözlük` arama kutusu) bağlamsal kelime tanımı.
- **F7 Anlama Quizi**: Karıştırılmış şıklar, **`Anlama sorusu`** / **`Boşluk doldurma (önizleme sorusu)`** rozeti, yerel skorlama ve açıklama.
- **F8 Ölçüm Paneli**: Başlat/Bitir durum makinesi, TTS'ten ayrılmış aktif okuma süresi, `olcum_tamam` bayrağı, SQLite aynalama ve **13 kolonlu anonim CSV**.
- **F9 Öğretmen / Ebeveyn Modu**: PIN korumalı (varsayılan `1234`, değiştirilebilir), seviye kilidi, metin paketi ekleme ve öğrenci kodu filtreli raporlar.
- **F10 Gizlilik Paneli**: Canlı `Dış ağ isteği: 0` sayacı, model SHA-256 doğrulaması ve `localStorage` + önbellek + SQLite temizleyen onaylı `Tüm Verileri Sil`.

## Yerel Kurulum (8 GB RAM / GPU Gerekmez)

```bash
cd readease
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt

# İsteğe bağlı yerel Türkçe TTS (Windows'ta PATH gerektirmez)
pip install piper-tts

# Tek seferlik model + SHA-256 doğrulama + isteğe bağlı Piper ses kurulumu
python scripts/setup_model.py --profile default --with-piper

# Tek komutla başlat (kök dist/ yoksa ve Node varsa derler; 127.0.0.1:8765)
./scripts/start.sh   # Windows: scripts\start.bat
```

### USB ile İnternetsiz Doğrulama
`.gguf` ve yanındaki `.sha256` dosyasını `readease/models/` klasörüne kopyalayıp `python scripts/setup_model.py --profile default` çalıştırın. Yan `.sha256` dosyanız yoksa ve kaynağa kesinlikle güveniyorsanız `--trust-local` bayrağını kullanın.

## Model Profilleri ve Lisans Özeti
- **Düşük (4 GB RAM)**: `Qwen2.5-1.5B-Instruct` Q4_K_M *(Apache-2.0)*
- **Varsayılan (8 GB RAM)**: `Qwen2.5-3B-Instruct` Q4_K_M *(Qwen Research License — ticari olmayan)*
- **Yüksek (16 GB RAM)**: `Meta-Llama-3.1-8B-Instruct` Q4_K_M *(Meta Llama 3.1 Community License)*
- **Türkçe Yüksek (16 GB RAM)**: `ytu-ce-cosmos/Turkish-Gemma-9b-T1-GGUF` *(Gemma Terms of Use)*

## Testler
```bash
# Kök dizinde TypeScript testleri
npm test

# Python çekirdek testleri (C++ llama-cpp derlemesi gerektirmez)
pip install -r readease/backend/requirements-core.txt
pytest readease/tests -q
```

## Belgeler
- `docs/MIMARI.md`
- `docs/PILOT-PROTOKOLU.md`
- `docs/VELI-ONAM-FORMU.md`
- `docs/SINIRLILIKLAR.md`
- `docs/DEMO-SENARYOSU.md`
