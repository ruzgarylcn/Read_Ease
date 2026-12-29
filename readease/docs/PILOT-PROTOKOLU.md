# ReadEase 2 Haftalık Pilot Protokolü

## Amaç ve Kapsam
Bu pilot çalışma, ReadEase'in çevrimdışı ve disleksi dostu okuma desteğinin okuma hızı (WPM), anlama doğruluğu ve kullanıcı memnuniyeti üzerindeki etkisini küçük bir grupta ölçmek amacıyla tasarlanmıştır.

- **Katılımcı sayısı**: 5–10 öğrenci (10–18 yaş)
- **Süre**: 2 hafta
- **Ön koşul**: Küçük yaştaki her katılımcı için imzalı veli onam formu (`VELI-ONAM-FORMU.md`) zorunludur.
- **Anonimlik**: Katılımcılar yalnızca anonim kodlarla (`OGR-01`, `OGR-02`, ...) izlenir; isim, soyisim, okul numarası veya iletişim bilgisi sisteme girilmez.

## Kamera / Görsel Kaynaklı Metinlerin Pilot Etiketi
- **Kamerayla Tara** ile eklenen metinler kitaplıkta **`Kamera`** (`source: 'kamera'`, `gradeLabel: 'Kamera Taraması'`), dosyadan yüklenen görseller ise **`Görsel`** (`source: 'gorsel'`, `gradeLabel: 'Görsel Taraması'`) olarak etiketlenir.
- Görüntü dosyaları asla kaydedilmez veya dışa aktarılmaz; pilot analizi sırasında yalnızca çıkarılmış metin ve anonim oturum ölçümleri yer alır.
- Düşük güven skorlu (`<%60`) taramalarda öğrencinin/öğretmenin düzenleme ekranında metni düzeltmiş olması önerilir.

## WPM Ölçüm Metodolojisi
- Öğrenci **"Okumayı Başlat"** düğmesine bastığında aktif okuma sayacı başlar (`idle → reading`).
- OCR tarama süresi ölçüm dışında tutulur (`readingState = 'idle'`).
- Okuma süresi yalnızca şu koşulların tamamı sağlandığında ilerler: **Oku** sekmesi açık, sekme görünür, Ayarlar çekmecesi kapalı, son 30 sn içinde etkileşim var ve **TTS oynatmıyor**.
- **TTS dinleme süresi** okuma süresine (WPM) karıştırılmaz; panelde ayrı bir satırda gösterilir.
- Öğrenci **"Okumayı Bitir"** düğmesine bastığında süre kilitlenir (`reading → finished`) ve kayıtta **`olcum_tamam = 1`** yazılır.
- Bitirmeden kaydedilen oturumlarda Quiz paneli kalıcı uyarı gösterir ve CSV'de **`olcum_tamam = 0`** kaydedilir.

## Haftalık Akış

### Hafta 1 — Ön Test (Orijinal Metin)
1. Öğretmen/ebeveyn modu üzerinden anonim öğrenci kodu girilir (`OGR-01`).
2. Öğrenci **"Okumayı Başlat"** der, orijinal metni standart görünümde okur ve **"Okumayı Bitir"** düğmesine basar.
3. **Ön Test** modunda 5 soruluk quiz çözülür ve memnuniyet puanı (1–5) işaretlenir.
4. Oturum kaydedilir (yerel LLM bağlıysa SQLite'a da otomatik aynalanır).

### Hafta 2 — Son Test (ReadEase Sade Mod)
1. Aynı öğrenci kodu ile eşdeğer zorlukta yeni bir metin seçilir (veya basılı metin kamerayla taranır).
2. Öğrenci kendi tercih ettiği tema, font (varsayılan OpenDyslexic), hece renklendirme ve okuma cetveli ayarlarını açar; metni **Orta** (veya öğretmen kilitli) seviyede sadeleştirir.
3. **"Okumayı Başlat"** → okuma → **"Okumayı Bitir"** adımları tamamlanır; istenirse sonrasında yerel sesle özet dinlenir.
4. **Son Test** modunda 5 soruluk quiz çözülür ve memnuniyet puanı (1–5) işaretlenir.
5. **Ölçüm Paneli → Anonim CSV İndir** ile 13 kolonlu anonim veri dışa aktarılır.

## KVKK ve Veri Güvenliği Notu
- Tüm oturumlar, metinler ve ayarlar yalnızca cihazda tutulur (`localStorage` ve bağlıysa yerel SQLite).
- Dış sunucuya, analitik servisine, bulut OCR servisine veya bulut ses motoruna hiçbir veri aktarılmaz.
- CSV dışa aktarımı yalnızca şu **13 anonim kolonu** içerir:
  `ogrenci_kodu, oturum_id, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet, olcum_tamam`
- Pilot bitiminde Gizlilik Panelindeki **"Tüm Verileri Sil"** düğmesiyle `localStorage`, önbellekler ve bağlıysa SQLite veritabanındaki tüm kayıtlar kalıcı olarak silinir; **3 örnek metin** otomatik geri yüklenir.
