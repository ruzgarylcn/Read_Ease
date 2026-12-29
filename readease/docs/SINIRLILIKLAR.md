# ReadEase Sınırlılıkları (v1)

- **Tarayıcı Önizlemesi vs. Yerel LLM**: Canlı web önizlemesinde yerel GGUF modeli çalışmadığında kural tabanlı Türkçe motor devreye girer. Bu motor yalnızca önizleme/fallback katmanıdır ve bağlamsal derinliği yerel LLM (ör. Qwen2.5-3B-Instruct Q4_K_M) kadar yüksek değildir.
- **Taranmış PDF'ler (OCR v2 Kapsamı)**: Yalnızca metin katmanı içeren PDF dosyaları doğrudan okunabilir. Görüntü olarak taranmış PDF'lerde kullanıcıya metni kopyalayıp yapıştırması önerilir.
- **Yerel Türkçe Ses Bulunabilirliği**: Gizlilik gereği bulut TTS sesleri kesinlikle engellenir. Cihazda yerel Türkçe Web Speech sesi yoksa web önizlemesinde seslendirme durdurulur ve uyarı gösterilir; masaüstü kurulumda Piper TTS (`tr_TR-dfki-medium`) kurulmalıdır.
- **CPU Çıkarım Hızı**: GPU olmayan 8 GB RAM / 4 çekirdek dizüstülerde 500 kelimelik metnin Qwen2.5-3B Q4_K_M ile sadeleştirilmesi donanıma bağlı olarak 30–60 saniye sürebilir.
- **v2 Kapsamına Ertelenenler**: OCR (Tesseract.js), tarayıcı uzantısı, Tauri masaüstü paketleme, mobil yerel uygulama ve sesli okuma tanıma (STT).
