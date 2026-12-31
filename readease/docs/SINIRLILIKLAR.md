# ReadEase Sınırlılıkları (İterasyon 5)

- **Yerel Kamera OCR (Yalnızca Basılı Metin)**:
  - Tesseract.js WASM (`tur`, `OEM.LSTM_ONLY`) yalnızca **basılı Türkçe metinler** içindir; **el yazısı desteklenmez**.
  - Düşük ışık, gölge, eğik çekim veya bulanık fotoğraflarda hata oranı artar; metni okuma alanına açmadan önce düzenleme ekranında mutlaka gözden geçirin.
  - Güven skoru rehberi: **≥%80 Yüksek güven**, **%60–79 Orta güven — kontrol et**, **<%60 Düşük güven — metni gözden geçir**.
  - **Ölçüm ayrımı**: OCR işleme süresi okuma süresine (WPM) dahil edilmez; kullanıcı okuma alanında **"Okumayı Başlat"** düğmesine bastığında ölçüm başlar.
  - **Performans hedefi (saha doğrulaması gerekir)**: 4 çekirdekli CPU üzerinde 1080p basılı metin için <15 sn hedefi tahmini bir performans bütçesidir; bu ortamda gerçek kamera donanımı bulunmadığından fiziksel cihazda ölçülmelidir.
- **Sesli Okuma (TTS) Kararı**:
  Geliştirme sürecinde iki yerel ses sentezi motoru prototip olarak denenmiş; Türkçe telaffuz doğallığı hedef kullanıcı grubu için yetersiz bulunduğundan sesli okuma özelliği nihai üründen çıkarılmıştır. Bu karar, düşük kaliteli seslendirmenin disleksili okuyucuda yanlış telaffuz öğrenimini pekiştirme riskini önlemek amacıyla alınmıştır. Daha doğal Türkçe ses üreten çevrimdışı modellerle sesli okuma, gelecek çalışma olarak planlanmaktadır.
- **Uygulama İçi Quiz Bulunmaması**: Bu sürümde otomatik quiz ve öğretmen/ebeveyn modu yer almamaktadır. Okuduğunu anlama ölçümü kâğıt üzerinde yapılır ve sonuçlar isteğe bağlı olarak **Oturumu Kaydet** penceresine girilir. CSV şemasındaki `quiz_dogru` ve `quiz_toplam` kolon adları geriye dönük uyumluluk için korunmuştur; test girilmediğinde boş bırakılır.
- **Tarayıcı Önizlemesi vs. Yerel LLM**: Yerel GGUF sunucusu bağlı olmadığında deterministik Türkçe kural motoru (`Kural motoru (önizleme)`) devreye girer. 12 kelime sınırını aşan fakat doğal bağlaç/virgül içermeyen cümleler tam bölünemediğinde **"{n} cümle kural motorunda tam sadeleştirilemedi."** uyarısı her zaman gösterilir.
- **Orijinal Metinde Times New Roman Gerekçesi**: Orijinal metnin başlangıçta **Times New Roman** ile gösterilmesi, sadeleştirilmiş/dönüştürülmüş yüzeylerin (**OpenDyslexic**) görsel ayrımını korumak ve kullanıcının alışık olduğu kaynak metin düzenini bozmamak içindir; orijinal metin fontu Ayarlar'dan değiştirilebilir.
- **Taranmış PDF'ler (OCR v2 Kapsamı)**: Yalnızca metin katmanı içeren PDF dosyaları doğrudan okunabilir. Görüntü olarak taranmış PDF sayfalarının fotoğrafını çekip **Kamerayla Tara** ile okuyabilir veya metni yapıştırabilirsiniz.
- **Tek Dosya Demo (`readease/index.html`)**: Yalnızca tanıtım amaçlıdır; **OpenDyslexic** fontu gömülü değildir, OCR / yerel LLM / çevrimdışı sözlük / oturum kaydı barındırmaz ve ana uygulama ile otomatik senkronize edilmez.
- **Model Lisansı**: Varsayılan `Qwen2.5-3B-Instruct` modeli **Qwen Research License** (ticari olmayan) kapsamındadır; ticari dağıtım için `Qwen2.5-1.5B-Instruct` (Apache-2.0) tercih edilmelidir (bkz. `THIRD_PARTY_NOTICES.md`).
- **v2 Kapsamına Ertelenenler**: Daha doğal çevrimdışı Türkçe TTS modelleri, çok sayfalı PDF OCR (Tesseract.js ile sayfa render), tarayıcı uzantısı, Tauri masaüstü paketleme ve sesli okuma tanıma (STT).
