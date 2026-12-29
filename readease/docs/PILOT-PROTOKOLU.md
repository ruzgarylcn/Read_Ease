# ReadEase 2 Haftalık Pilot Protokolü

## Amaç ve Kapsam
Bu pilot çalışma, ReadEase'in çevrimdışı ve disleksi dostu okuma desteğinin okuma hızı (WPM), anlama doğruluğu ve kullanıcı memnuniyeti üzerindeki etkisini küçük bir grupta ölçmek amacıyla tasarlanmıştır.

- **Katılımcı sayısı**: 5–10 öğrenci (10–18 yaş)
- **Süre**: 2 hafta
- **Ön koşul**: Küçük yaştaki her katılımcı için imzalı veli onam formu (`VELI-ONAM-FORMU.md`) zorunludur.
- **Anonimlik**: Katılımcılar yalnızca anonim kodlarla (`OGR-01`, `OGR-02`, ...) izlenir; isim, soyisim, okul numarası veya iletişim bilgisi sisteme girilmez.

## Haftalık Akış

### Hafta 1 — Ön Test (Orijinal Metin)
1. Öğretmen/ebeveyn modu üzerinden anonim öğrenci kodu girilir (`OGR-01`).
2. Öğrenci orijinal metni standart görünümde okur; aktif okuma süresi otomatik ölçülür.
3. Okuma sonunda **Ön Test** modunda 5 soruluk quiz çözülür ve memnuniyet puanı (1–5) işaretlenir.
4. Oturum kaydedilir.

### Hafta 2 — Son Test (ReadEase Sade Mod)
1. Aynı öğrenci kodu ile eşdeğer zorlukta yeni bir metin seçilir.
2. Öğrenci kendi tercih ettiği tema, font, hece renklendirme ve okuma cetveli ayarlarını açar; metni **Orta** (veya kilitli) seviyede sadeleştirir.
3. İsteğe bağlı olarak yerel sesle özet dinlenir.
4. **Son Test** modunda 5 soruluk quiz çözülür ve memnuniyet puanı (1–5) işaretlenir.
5. **Ölçüm Paneli → Anonim CSV İndir** ile veriler dışa aktarılır.

## İzlenecek Hipotezler (Öngörü, Taahhüt Değildir)
- Anlama doğruluğunda (quiz skoru) artış gözlenmesi beklenir.
- Okuma hızında (WPM) artış gözlenmesi beklenir.
- Öğrenci memnuniyet ortalamasının ≥ 4/5 olması beklenir.

## KVKK ve Veri Güvenliği Notu
- Tüm oturumlar, metinler ve ayarlar yalnızca cihazda tutulur.
- Dış sunucuya, analitik servisine veya bulut ses motoruna hiçbir veri aktarılmaz.
- CSV dışa aktarımı yalnızca şu anonim kolonları içerir:
  `ogrenci_kodu, oturum_id, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet`
- Pilot bitiminde Gizlilik Panelindeki **"Tüm Verileri Sil"** düğmesiyle cihazdaki tüm kayıtlar kalıcı olarak silinebilir.
