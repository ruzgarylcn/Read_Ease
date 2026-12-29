import assert from 'node:assert/strict';
import { contrastStretch, grayscale, otsuThreshold, trStatus } from '../../src/lib/ocr.ts';

// 1) grayscale testi (beyaz, siyah, saf kırmızı, saf yeşil)
const rgba = new Uint8ClampedArray([
  255, 255, 255, 255,
  0, 0, 0, 255,
  255, 0, 0, 255,
  0, 255, 0, 255,
]);
const gray = grayscale(rgba);
assert.equal(gray.length, 4);
assert.equal(gray[0], 255, 'Beyaz 255 olmalı');
assert.equal(gray[1], 0, 'Siyah 0 olmalı');
assert.equal(gray[2], 76, 'Saf kırmızı luminance ~76 olmalı');
assert.equal(gray[3], 150, 'Saf yeşil luminance ~150 olmalı');

// 2) contrastStretch testi
const stretched = contrastStretch(new Uint8Array([50, 100, 150]));
assert.equal(stretched[0], 0);
assert.equal(stretched[1], 128);
assert.equal(stretched[2], 255);

// 3) otsuThreshold bimodal dağılım (koyu yazı + açık zemin)
const bimodal = new Uint8Array([
  20, 25, 22, 28, 30,
  220, 225, 230, 228, 235,
]);
const threshold = otsuThreshold(bimodal);
assert.ok(threshold >= 30 && threshold <= 220, `Bimodal eşik arada olmalı, gelen: ${threshold}`);

// 4) Kenar durumları: boş ve tek renkli diziler
assert.equal(otsuThreshold(new Uint8Array(0)), 128, 'Boş görüntü varsayılan 128 dönmeli');
assert.equal(otsuThreshold(new Uint8Array([200, 200, 200, 200])), 140, 'Tek renkli görüntü 140 dönmeli');
assert.equal(contrastStretch(new Uint8Array(0)).length, 0, 'Boş kontrast germe boş dönmeli');
assert.deepEqual(
  Array.from(contrastStretch(new Uint8Array([90, 90, 90]))),
  [90, 90, 90],
  'Tek renkli kontrast germe bölme hatası vermemeli'
);

// 5) Türkçe durum çevirileri
assert.equal(trStatus('loading tesseract core'), 'OCR motoru yükleniyor');
assert.equal(trStatus('initializing tesseract'), 'Motor hazırlanıyor');
assert.equal(trStatus('loading language traineddata'), 'Türkçe dil verisi yükleniyor');
assert.equal(trStatus('initializing api'), 'Hazırlanıyor');
assert.equal(trStatus('recognizing text'), 'Metin okunuyor');
assert.equal(trStatus('bilinmeyen durum'), 'İşleniyor');

console.log('Başarılı: OCR ön işleme (grayscale, contrastStretch, otsuThreshold, trStatus) testleri geçti.');
