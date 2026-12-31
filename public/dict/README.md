# Çevrimdışı Türkçe Sözlük (`tr-dict.json`)

Bu klasördeki `tr-dict.json` dosyası, ReadEase uygulamasının çalışma anında hiçbir dış ağ isteği yapmadan kelime anlamı ve eş anlamlı araması yapabilmesi için yerelde paketlenen çevrimdışı Türkçe sözlük verisidir.

- **Kaynak depo**: [`bilalozdemir/tr-word-list`](https://github.com/bilalozdemir/tr-word-list)
- **Lisans**: **CC BY-SA 4.0** (`https://creativecommons.org/licenses/by-sa/4.0/`)
- **Veri kaynakları (yukarı akış README beyanı)**: Türk Dil Kurumu (`sozluk.gov.tr`) ve Wiktionary-TR
- **Kapsam**: 61.037 tek kelimelik Türkçe madde ve kısa tanım (`src/lib/turkishDict.ts` üzerinden yalnızca aynı kökenden `fetch('/dict/tr-dict.json')` ile tembel yüklenir)
- **Boyut**: ~3,9 MB ham / ~1,27 MB gzip
- **Çevrimdışı önbellek**: `vite.config.ts` içindeki Workbox `globPatterns` listesinde `json` uzantısı yer aldığından üretim derlemesinde Service Worker tarafından önbelleğe alınır.
