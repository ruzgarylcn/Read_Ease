# ReadEase — Uçak Modu ve Tek Port Üretim Demosu (3 Dakika)

**Toplam Süre:** ~3 dakika  
**Hedef:** İnternet tamamen kapalıyken (**uçak modu**) kamerayla yerel OCR, OpenDyslexic kilidi, çevrimdışı Türkçe sözlük, dürüst motor rozeti, oturum kaydı ve 13 kolonlu pilot çıktısını göstermek.

## Demo Öncesi Hazırlık
1. `./readease/scripts/start.sh` (Windows: `readease\scripts\start.bat`) komutunu çalıştırın (`dist/` ve `public/ocr/` yoksa otomatik üretilir).
2. Cihazı **uçak moduna** alın (Wi-Fi/Ethernet kapalı).
3. Tarayıcıda **`http://127.0.0.1:8765`** adresini açın.

## Akış

1. **(0:00 – 0:45) Uçak Modunda Kamerayla Tara (Yerel OCR)**  
   - **Anlatım:** "İnternet kapalı. Basılı bir Türkçe metni cihazdan çıkarmadan kamerayla tarıyoruz."
   - Araç çubuğundaki **Kamerayla Tara** düğmesine tıklayın (kamera yoksa dosya yükleme yolunu gösterin).
   - **Fotoğraf Çek** → ön işlenmiş siyah-beyaz önizleme → **Metni Oku** (Türkçe ilerleme çubuğu).
   - Güven rozeti ve düzenleme kutusunu gösterin; **Okuma Alanına Aç** diyerek yalnızca metni kitaplığa ekleyin (`Kamera` etiketiyle görünür).

2. **(0:45 – 1:30) Sadeleştirme, Çevrimdışı Sözlük ve OpenDyslexic Kilidi**  
   - **"Okumayı Başlat"** düğmesine basın (OCR süresinin okuma sayacına dahil edilmediğini vurgulayın).
   - Orijinal metnin **Times New Roman** ile açıldığını, **Sadeleştir** düğmesine basınca sadeleştirilmiş metin, özet ve sözlük yüzeylerinin tamamının **OpenDyslexic** fontuna kilitlendiğini gösterin.
   - Ayarlar'dan orijinal metin fontunu **Lexend** yapıp yalnızca orijinal alanın değiştiğini, sadeleştirilmiş/dönüştürülen yüzeylerin OpenDyslexic olarak kaldığını gösterin.
   - Bir kelimeye tıklayarak çevrimdışı Türkçe sözlükten (`/dict/tr-dict.json`) anlamını açın.

3. **(1:30 – 2:20) Okumayı Bitir ve Oturumu Kaydet**  
   - **"Okumayı Bitir"** düğmesine basın → **"Oturumu Kaydet"** düğmesine tıklayın.
   - Açılan pencerede otomatik hesaplanan süre / kelime / WPM özetini, **Orijinal / Sadeleştirilmiş** mod seçimini, isteğe bağlı **kâğıt anlama testi** (Doğru / Toplam) alanlarını ve **1–5 memnuniyet** puanlamasını gösterin.
   - **"Kaydet"** düğmesine basın ve **"Kaydedildi (OTR-...)"** onayını gösterin.

4. **(2:20 – 3:00) Gizlilik Paneli, Ölçüm Paneli ve 13 Kolonlu CSV**  
   - **Gizlilik** sekmesinde **"Dış ağ isteği: 0"** sayacını ve DevTools → Network sekmesinde uçak modunda sıfır dış istek olduğunu gösterin.
   - **Ölçüm** sekmesinde kaydedilen oturumu (`Anlama (kâğıt)` kolonu dahil) gösterip **Anonim CSV İndir** ile 13 kolonlu çıktıyı doğrulayın.
