# ReadEase 2 Haftalık Pilot Protokolü

## Amaç ve Kapsam
Bu pilot çalışma, ReadEase'in çevrimdışı ve disleksi dostu okuma desteğinin okuma hızı (WPM), anlama doğruluğu ve kullanıcı memnuniyeti üzerindeki etkisini küçük bir grupta ölçmek amacıyla tasarlanmıştır.

- **Katılımcı sayısı**: 5–10 öğrenci (10–18 yaş)
- **Süre**: 2 hafta
- **Ön koşul**: Küçük yaştaki her katılımcı için imzalı veli onam formu (`VELI-ONAM-FORMU.md`) ve okul ortamında uygulanacak çalışmalar için **MEB / ilgili kurum izni** zorunludur.
- **Anonimlik**: Katılımcılar yalnızca anonim kodlarla (`OGR-01`, `OGR-02`, ...) izlenir; isim, soyisim, okul numarası veya iletişim bilgisi sisteme girilmez.

## Kamera / Görsel Kaynaklı Metinlerin Pilot Etiketi
- **Kamerayla Tara** ile eklenen metinler kitaplıkta **`Kamera`** (`source: 'kamera'`, `gradeLabel: 'Kamera Taraması'`), dosyadan yüklenen görseller ise **`Görsel`** (`source: 'gorsel'`, `gradeLabel: 'Görsel Taraması'`) olarak etiketlenir.
- Görüntü dosyaları asla kaydedilmez veya dışa aktarılmaz; pilot analizi sırasında yalnızca çıkarılmış metin ve anonim oturum ölçümleri yer alır.
- Düşük güven skorlu (`<%60`) taramalarda düzenleme ekranında metnin gözden geçirilip düzeltilmiş olması önerilir.

## WPM Ölçüm Metodolojisi
- Öğrenci **"Okumayı Başlat"** düğmesine bastığında aktif okuma sayacı başlar (`idle → reading`).
- OCR tarama süresi ölçüm dışında tutulur (`readingState = 'idle'`).
- Okuma süresi yalnızca şu koşulların tamamı sağlandığında ilerler: **Oku** sekmesi açık, sekme görünür, Ayarlar çekmecesi kapalı ve son 30 sn içinde etkileşim var.
- Öğrenci **"Okumayı Bitir"** düğmesine bastığında süre kilitlenir (`reading → finished`) ve açılan **"Oturumu Kaydet"** penceresinden kaydedilen oturumlarda **`olcum_tamam = 1`** yazılır.
- Aynı ölçümün yanlışlıkla iki kez kaydedilmesi engellenir; yeniden ölçmek için **"Yeniden Ölç"** kullanılır.

## Anlama Testi (Kâğıt Üzerinde)
- Uygulama içi otomatik quiz özelliği bu sürümde yer almamaktadır.
- Pilot çalışmada her metin için **kâğıt üzerinde 5 soruluk çoktan seçmeli anlama testi** uygulanır.
- Test sonuçları (**Doğru** / **Toplam**) isteğe bağlı olarak **Oturumu Kaydet** penceresindeki **"Anlama testi (isteğe bağlı — kâğıt)"** bölümüne girilebilir; boş bırakıldığında `NULL` (CSV'de boş hücre) kaydedilir.

## Haftalık Akış

### Hafta 1 — Ön Test (Orijinal Metin)
1. Ayarlar çekmecesinden anonim öğrenci kodu girilir (`OGR-01`).
2. Öğrenci **"Okumayı Başlat"** der, orijinal metni standart görünümde okur ve **"Okumayı Bitir"** düğmesine basar.
3. Kâğıt üzerindeki 5 soruluk anlama testi uygulanır.
4. **"Oturumu Kaydet"** penceresinde mod olarak **Orijinal** seçilir; istenirse doğru/toplam sayısı ve memnuniyet puanı (1–5) girilip kaydedilir (yerel LLM bağlıysa SQLite'a da otomatik aynalanır).

### Hafta 2 — Son Test (ReadEase Sade Mod)
1. Aynı öğrenci kodu ile eşdeğer zorlukta yeni bir metin seçilir (veya basılı metin kamerayla taranır).
2. Öğrenci tercih ettiği tema, orijinal font, hece renklendirme ve okuma cetveli ayarlarını açar; metni **Orta** (veya seçilen) seviyede sadeleştirir. Sadeleştirilmiş yüzeyler her zaman OpenDyslexic kullanır.
3. **"Okumayı Başlat"** → okuma → **"Okumayı Bitir"** adımları tamamlanır.
4. Kâğıt üzerindeki 5 soruluk anlama testi uygulanır ve **"Oturumu Kaydet"** penceresinden **Sadeleştirilmiş** modu seçilerek kaydedilir.
5. **Ölçüm Paneli → Anonim CSV İndir** ile 13 kolonlu anonim veri dışa aktarılır.

## KVKK ve Veri Güvenliği Notu
- Tüm oturumlar, metinler ve ayarlar yalnızca cihazda tutulur (`localStorage` ve bağlıysa yerel SQLite).
- Dış sunucuya, analitik servisine veya bulut OCR servisine hiçbir veri aktarılmaz.
- CSV dışa aktarımı yalnızca şu **13 anonim kolonu** içerir:
  `ogrenci_kodu, oturum_id, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam`
  *(Geriye dönük şema uyumluluğu için `quiz_dogru` ve `quiz_toplam` kolon adları korunmuştur; değerler kâğıt üzerinde uygulanan anlama testine aittir ve girilmediğinde boş bırakılır.)*
- Pilot bitiminde Gizlilik Panelindeki **"Tüm Verileri Sil"** düğmesiyle `localStorage`, önbellekler ve bağlıysa SQLite veritabanındaki tüm kayıtlar kalıcı olarak silinir; **3 örnek metin** otomatik geri yüklenir.
