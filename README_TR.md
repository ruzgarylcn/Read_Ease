# ReadEase — %100 Çevrimdışı, Gizlilik Odaklı Türkçe Okuma Asistanı

ReadEase, disleksi tanılı öğrencilerin (10–18 yaş) yoğun Türkçe metinleri **veriyi cihazdan asla çıkarmadan** okuyabilmesi, sadeleştirebilmesi, yerel sesle dinleyebilmesi ve okuma gelişimini ölçebilmesi için geliştirilmiştir.

- **Çalışma anında sıfır ağ**: `fetch`/`XMLHttpRequest` koruyucusu yalnızca `localhost`, `127.0.0.1`, `::1` ve aynı köken isteklerine izin verir. Üretim CSP politikasında `script-src` içinde `'unsafe-inline'` bulunmaz.
- **Dürüst motor rozeti**: Arayüz her zaman gerçekten çalışan katmanı gösterir: **`Kural motoru (önizleme)`** veya **`Yerel LLM bağlı · <model adı>`**.
- **Gizlilik öncelikli TTS**: Yalnızca `voice.localService === true` ve bulut adı içermeyen sesler kullanılır; yedek olarak yerel Piper TTS (`tr_TR-dfki-medium`) devreye girer. Bulut sesleri asla çağrılmaz.
- **Tek portta üretim modu**: Derlenen arayüz (`dist/`) doğrudan FastAPI sunucusu tarafından `http://127.0.0.1:8765` üzerinden sunulur.

## Hızlı Başlangıç (Sadece Arayüz / Kural Motoru Önizleme)

```bash
npm ci
npm run dev      # Geliştirme: http://localhost:3000
npm run lint     # TypeScript kontrolü
npm test         # TypeScript birim ve SSE ayrıştırma testleri
npm run build    # Üretim derlemesi (dist/)
```

## Tam Çevrimdışı Yerel LLM Kurulumu (Python + llama.cpp, GPU Gerekmez)

```bash
python3 -m venv readease/.venv
source readease/.venv/bin/activate  # Windows: readease\.venv\Scripts\activate
pip install -r readease/backend/requirements.txt

# Tek seferlik model + isteğe bağlı Piper Türkçe TTS kurulumu
python readease/scripts/setup_model.py --profile default --with-piper

# Tek portta başlat (dist/ yoksa ve Node varsa otomatik derler)
./readease/scripts/start.sh   # Windows: readease\scripts\start.bat
```

Tarayıcıda **`http://127.0.0.1:8765`** adresini açın. Arayüz yerel backend'i sessizce algılar ve model yüklüyse otomatik olarak **`Yerel LLM bağlı · <model adı>`** rozetine geçer.

> **Lisans Uyarısı**: Varsayılan 8 GB RAM profilindeki `Qwen2.5-3B-Instruct` modeli **Qwen Research License** altındadır (ticari olmayan kullanım). Ticari kullanım gereksiniminiz varsa `--profile low` (`Qwen2.5-1.5B-Instruct`, Apache-2.0) profilini tercih edin. Ayrıntılar için `THIRD_PARTY_NOTICES.md` dosyasına bakın.

## Testler

```bash
npm test                                    # TS: heceleme, quiz, kural motoru, SSE
pytest readease/tests -q                    # Python: API, SSE, şema, CSV, parçalama
```

## Dokümantasyon
- `readease/docs/MIMARI.md` — Mimari, SSE akış ve okuma ölçüm durum diyagramları
- `readease/docs/PILOT-PROTOKOLU.md` — 2 haftalık ölçülebilir pilot ve 13 kolonlu anonim CSV
- `readease/docs/SINIRLILIKLAR.md` — Bilinen kısıtlar, Windows Piper notu ve performans hedefleri
- `readease/docs/DEMO-SENARYOSU.md` — Uçak modu ve tek portta üretim demosu
- `readease/docs/VELI-ONAM-FORMU.md` — Veli onam formu şablonu
- `models/README.md` — USB ile çevrimdışı model dağıtım adımları
