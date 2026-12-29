# ReadEase — Uçak Modu ve Tek Port Üretim Demosu (3 Dakika)

**Toplam Süre:** ~3 dakika  
**Hedef:** İnternet tamamen kapalıyken (**uçak modu**) kamerayla yerel OCR, OpenDyslexic kilidi, dürüst motor rozeti, Piper TTS ve 13 kolonlu pilot çıktısını göstermek.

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

2. **(0:45 – 1:25) Sadeleştirme ve OpenDyslexic Kilidi**  
   - **"Okumayı Başlat"** düğmesine basın (OCR süresinin okuma sayacına dahil edilmediğini vurgulayın).
   - **Sadeleştir** düğmesine tıklayın; yan yana karşılaştırma, özet, sözlük ve quiz şıklarının tamamının **OpenDyslexic** fontuyla çizildiğini gösterin.
   - Ayarlar'dan fontu **Lexend** yapıp tüm dönüşüm yüzeylerinin anında değiştiğini, sonra geri OpenDyslexic'e döndüğünüzü gösterin.

3. **(1:25 – 1:55) Özet/Sözlük Sesli Okuma ve Piper Yedeği**  
   - **Özet Çıkar** → **Özeti Dinle** düğmesine basın.
   - Bulut seslerinin kapalı olduğunu, yerel ses yoksa Piper (`tr_TR-dfki-medium`) WAV yedeğinin çalıştığını ve TTS oynarken okuma sayacının artmadığını gösterin.

4. **(1:55 – 2:25) Quiz ve Oturum Kaydı**  
   - **"Okumayı Bitir"** → **Quiz** sekmesi → **Soruları Oluştur**.
   - Şıkların OpenDyslexic ile çizildiğini ve rozetin **`Anlama sorusu`** / **`Boşluk doldurma (önizleme sorusu)`** bilgisini dürüstçe gösterdiğini belirtin.
   - Memnuniyet puanı verip oturumu kaydedin.

5. **(2:25 – 3:00) Gizlilik Paneli ve 13 Kolonlu CSV**  
   - **Gizlilik** sekmesinde **"Dış ağ isteği: 0"** sayacını ve DevTools → Network sekmesinde uçak modunda sıfır dış istek olduğunu gösterin.
   - **Ölçüm** sekmesinden **Anonim CSV İndir** ile 13 kolonlu çıktıyı doğrulayın.
