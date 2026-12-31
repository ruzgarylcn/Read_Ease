# ReadEase Sınırlılıkları (İterasyon 4)

- **Yerel Kamera OCR (Yalnızca Basılı Metin)**:
  - Tesseract.js WASM (`tur`, `OEM.LSTM_ONLY`) yalnızca **basılı Türkçe metinler** içindir; **el yazısı desteklenmez**.
  - Düşük ışık, gölge, eğik çekim veya bulanık fotoğraflarda hata oranı artar; metni okuma alanına açmadan önce düzenleme ekranında mutlaka gözden geçirin.
  - Güven skoru rehberi: **≥%80 Yüksek güven**, **%60–79 Orta güven — kontrol et**, **<%60 Düşük güven — metni gözden geçir**.
  - **Ölçüm ayrımı**: OCR işleme süresi okuma süresine (WPM) dahil edilmez; kullanıcı okuma alanında **"Okumayı Başlat"** düğmesine bastığında ölçüm başlar.
  - **Performans hedefi (saha doğrulaması gerekir)**: 4 çekirdekli CPU üzerinde 1080p basılı metin için <15 sn hedefi tahmini bir performans bütçesidir; bu ortamda gerçek kamera donanımı bulunmadığından fiziksel cihazda ölçülmelidir.
- **Tarayıcı Önizlemesi vs. Yerel LLM**: Yerel GGUF sunucusu bağlı olmadığında deterministik Türkçe kural motoru (`Kural motoru (önizleme)`) devreye girer. 12 kelime sınırını aşan fakat doğal bağlaç/virgül içermeyen cümleler tam bölünemediğinde **"{n} cümle kural motorunda tam sadeleştirilemedi."** uyarısı her zaman gösterilir.
- **Orijinal Metinde Times New Roman Gerekçesi**: Orijinal metnin başlangıçta **Times New Roman** ile gösterilmesi, sadeleştirilmiş/dönüştürülmüş yüzeylerin (**OpenDyslexic**) görsel ayrımını korumak ve kullanıcının alışık olduğu kaynak metin düzenini bozmamak içindir; orijinal metin fontu Ayarlar'dan değiştirilebilir.
- **Quiz Soru Türü Ayrımı**: Kural motorunda örnek banka dışındaki metinler için üretilen sorular **`Boşluk doldurma (önizleme sorusu)`** rozetiyle dürüstçe işaretlenir. Gerçek okuduğunu anlama soruları (**`Anlama sorusu`**) yerel LLM bağlıyken üretilir.
- **Taranmış PDF'ler (OCR v2 Kapsamı)**: Yalnızca metin katmanı içeren PDF dosyaları doğrudan okunabilir. Görüntü olarak taranmış PDF sayfalarının fotoğrafını çekip **Kamerayla Tara** ile okuyabilir veya metni yapıştırabilirsiniz.
- **Yerel Türkçe Ses (Web Speech → Piper → eSpeak-NG WASM)**: Gizlilik gereği bulut TTS sesleri kesinlikle engellenir. Yerel Türkçe Web Speech sesi yoksa masaüstünde Piper TTS (`tr_TR-dfki-medium`) önceliklidir (Windows'ta `piper` ikilisi `PATH` içinde değilse Python **`piper-tts`** paketi kullanılır). Piper da yoksa yerleşik **eSpeak-NG WASM** devreye girer; eSpeak-NG sesi doğası gereği robotiktir ve doğal ses kalitesi için Piper tercih edilmelidir.
- **Tek Dosya Demo (`readease/index.html`)**: Yalnızca tanıtım amaçlıdır; **OpenDyslexic** fontu gömülü değildir, OCR / yerel LLM / eSpeak-NG WASM barındırmaz ve ana uygulama ile otomatik senkronize edilmez.
- **Model Lisansı**: Varsayılan `Qwen2.5-3B-Instruct` modeli **Qwen Research License** (ticari olmayan) kapsamındadır; ticari dağıtım için `Qwen2.5-1.5B-Instruct` (Apache-2.0) tercih edilmelidir. Yerleşik eSpeak-NG WASM **GPL-3.0** lisanslıdır (bkz. `THIRD_PARTY_NOTICES.md`).
- **v2 Kapsamına Ertelenenler**: Çok sayfalı PDF OCR (Tesseract.js ile sayfa render), tarayıcı uzantısı, Tauri masaüstü paketleme ve sesli okuma tanıma (STT).
