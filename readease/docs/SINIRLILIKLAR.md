# ReadEase Sınırlılıkları (İterasyon 2)

- **Tarayıcı Önizlemesi vs. Yerel LLM**: Yerel GGUF sunucusu bağlı olmadığında deterministik Türkçe kural motoru (`Kural motoru (önizleme)`) devreye girer. Bu motor yalnızca önizleme/fallback katmanıdır:
  - Karmaşık veya çok katmanlı cümlelerde anlam kayması riskine karşı riskli eş anlamlı dönüşümler çıkarılmıştır; yine de kural tabanlı sadeleştirme LLM kalitesinde değildir.
  - 12 kelime sınırını aşan fakat doğal bağlaç/virgül içermeyen cümleler tam bölünemediğinde arayüzde **"{n} cümle kural motorunda tam sadeleştirilemedi."** uyarısı gösterilir.
  - Özel isim, tarih, sayı ve birimler eksik çıkarsa ilgili cümlede orijinal metin korunur ve uyarı üretilir.
- **Quiz Soru Türü Ayrımı**: Kural motorunda örnek banka dışındaki metinler için üretilen sorular **`Boşluk doldurma (önizleme sorusu)`** rozetiyle dürüstçe işaretlenir. Gerçek okuduğunu anlama soruları (**`Anlama sorusu`**) yerel LLM bağlıyken üretilir.
- **Taranmış PDF'ler (OCR v2 Kapsamı)**: Yalnızca metin katmanı içeren PDF dosyaları doğrudan okunabilir. Görüntü olarak taranmış PDF'lerde metni kopyalayıp yapıştırmanız önerilir.
- **Yerel Türkçe Ses ve Windows Piper Notu**: Gizlilik gereği bulut TTS sesleri kesinlikle engellenir. Yerel Türkçe Web Speech sesi yoksa masaüstünde Piper TTS (`tr_TR-dfki-medium`) kullanılır. Windows'ta `piper` ikilisinin `PATH` içinde olmaması durumunda Python **`piper-tts`** paketi öncelikli olarak çağrılır (`pip install piper-tts` ve `python readease/scripts/setup_model.py --with-piper`). Hız değişikliği Piper modunda **sonraki cümlede** geçerli olur.
- **Performans Hedefi (Doğrulama Bekleyen Tahmin)**: GPU olmayan 8 GB RAM / 4 çekirdek dizüstülerde `Qwen2.5-3B-Instruct Q4_K_M` ile 500 kelimelik metnin sadeleştirilmesi için 30–60 saniye hedefi bir **performans tahmini**dir; hedef donanımda saha ölçümüyle doğrulanmalıdır.
- **Model Lisansı**: Varsayılan `Qwen2.5-3B-Instruct` modeli **Qwen Research License** (ticari olmayan) kapsamındadır; ticari dağıtım için `Qwen2.5-1.5B-Instruct` (Apache-2.0) veya uygun lisanslı bir model seçilmelidir.
- **v2 Kapsamına Ertelenenler**: OCR (Tesseract.js), tarayıcı uzantısı, Tauri masaüstü paketleme, mobil yerel uygulama ve sesli okuma tanıma (STT).
