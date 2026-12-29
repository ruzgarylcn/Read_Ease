# ReadEase — Uçak Modu ve Tek Port Üretim Demosu (3 Dakika)

**Toplam Süre:** ~3 dakika  
**Hedef:** Jüriye veya öğretmene internet tamamen kapalıyken (`uçak modu`) gizliliği, dürüst motor rozetini, disleksi dostu erişilebilirliği ve ölçülebilir pilot akışını göstermek.

## Demo Öncesi Hazırlık (İsteğe Bağlı Yerel LLM ile)
1. `./readease/scripts/start.sh` (Windows: `readease\scripts\start.bat`) komutunu çalıştırın.
   - Kök `dist/` yoksa otomatik derlenir ve `http://127.0.0.1:8765` adresinde **tek portta** yayına alınır.
2. Cihazı **uçak moduna** alın (Wi-Fi/Ethernet kapalı).
3. Tarayıcıda **`http://127.0.0.1:8765`** adresini açın.

## Akış

1. **(0:00 – 0:30) Metin Seçimi ve Disleksi Görünümü**  
   - **Anlatım:** "ReadEase şu an uçak modunda ve tek porttan çalışıyor. İlk olarak ilkokul fen metnini açıyoruz."
   - `Bitkilerin Gizli Mutfağı: Fotosentez` kartını seçin.
   - **Hece Renkleri** ve **Okuma Cetveli** düğmelerini açın; klavye ile `Tab` → cümle üzerinde `←/→` → `Enter` ile sözlüğü açıp `Esc` ile kapatın.

2. **(0:30 – 1:05) Ölçümlü Okuma ve Sadeleştirme**  
   - **"Okumayı Başlat"** düğmesine tıklayın; sayaç ilerlerken okuma cetveliyle takip edin.
   - Üst çubuktaki aktif motor rozetini gösterin: **`Yerel LLM bağlı · <model>`** veya **`Kural motoru (önizleme)`**.
   - **Sadeleştir** düğmesine basın; SSE akışıyla parça parça gelen yan yana karşılaştırmayı ve korunan terimler sözlüğünü gösterin.
   - Yerel LLM hata verirse sessiz fallback olmadığını, **"Kural motoruyla dene"** seçeneğinin kullanıcı onayına bırakıldığını vurgulayın.
   - Okuma tamamlanınca **"Okumayı Bitir"** düğmesine basın (`olcum_tamam = 1`).

3. **(1:05 – 1:35) Sesli Özet ve Gizlilik Korumalı TTS**  
   - **Özet Çıkar** → **Özeti Dinle** düğmesine tıklayın.
   - TTS oynarken okuma sayacının **artmadığını**, dinleme süresinin ayrı ölçüldüğünü gösterin.
   - Bulut seslerinin kesinlikle çağrılmadığını (yerel ses yoksa Piper `tr_TR-dfki-medium` kullanıldığını) belirtin.

4. **(1:35 – 2:10) Anlama Quizi**  
   - **Quiz** sekmesine geçin, **Soruları Oluştur** düğmesine basın.
   - Rozette **`Anlama sorusu`** veya **`Boşluk doldurma (önizleme sorusu)`** bilgisinin dürüstçe göründüğünü gösterin.
   - Memnuniyet yüz ifadesini (`1–5`) seçip **Oturumu Ölçüm Paneline Kaydet** düğmesine basın.

5. **(2:10 – 2:40) Gizlilik Paneli**  
   - **Gizlilik** sekmesinde **"Dış ağ isteği: 0"** canlı sayacını ve heceleme doğrulama tablosunu (`öğretmen → öğ-ret-men` vb.) gösterin.
   - DevTools → Network sekmesinde uçak modunda sıfır dış istek olduğunu doğrulayın.

6. **(2:40 – 3:00) Ölçüm ve 13 Kolonlu Anonim CSV**  
   - **Ölçüm** sekmesinden **Anonim CSV İndir** düğmesine basın ve son kolonun `olcum_tamam` olduğunu gösterin.
