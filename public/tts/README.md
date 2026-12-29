# Yerel TTS Varlıkları

Bu klasördeki `espeak-ng.js` ve `espeak-ng.data` dosyaları `npm run copy-tts-assets` (`predev` / `prebuild`) tarafından `node_modules/@echogarden/espeak-ng-emscripten` paketinden otomatik kopyalanır ve git'e eklenmez.

Tamamen çevrimdışı, tarayıcı içi Türkçe (`tr`) seslendirme sağlar; hiçbir dış ağ isteği yapılmaz.
