import { createWorker, OEM, Worker } from 'tesseract.js';
import { OcrResult } from './types';

let workerPromise: Promise<Worker> | null = null;
let progressCallback: ((status: string, progress: number) => void) | null = null;

/**
 * Tesseract durum metinlerini sade Türkçeye çevirir.
 */
export function trStatus(status: string): string {
  switch (status) {
    case 'loading tesseract core':
      return 'OCR motoru yükleniyor';
    case 'initializing tesseract':
      return 'Motor hazırlanıyor';
    case 'loading language traineddata':
      return 'Türkçe dil verisi yükleniyor';
    case 'initializing api':
      return 'Hazırlanıyor';
    case 'recognizing text':
      return 'Metin okunuyor';
    default:
      return 'İşleniyor';
  }
}

/**
 * Tekil, tembel yüklenen yerel Tesseract worker'ı döndürür.
 * Tüm yollar same-origin (/ocr/...) olduğu için dış ağ isteği yapılmaz.
 */
export function getOcrWorker(
  onProgress: (status: string, progress: number) => void
): Promise<Worker> {
  progressCallback = onProgress;
  if (!workerPromise) {
    workerPromise = createWorker('tur', OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      gzip: true,
      logger: (m) => {
        progressCallback?.(trStatus(m.status), typeof m.progress === 'number' ? m.progress : 0);
      },
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/**
 * Çalışan OCR worker'ını sonlandırır ve bir sonraki tarama için durumu sıfırlar.
 */
export async function cancelOcr(): Promise<void> {
  const current = workerPromise;
  workerPromise = null;
  progressCallback = null;
  if (current) {
    try {
      const worker = await current;
      await worker.terminate();
    } catch {
      // Worker zaten kapandıysa veya başlatma başarısız olduysa sessizce yok say
    }
  }
}

/**
 * RGBA piksel dizisini luminance yöntemiyle gri tonlamalı (0-255) diziye dönüştürür.
 * Saf fonksiyon — doğrudan test edilebilir.
 */
export function grayscale(rgba: Uint8ClampedArray): Uint8Array {
  const count = Math.floor(rgba.length / 4);
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const lum = Math.round(0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]);
    out[i] = Math.max(0, Math.min(255, lum));
  }
  return out;
}

/**
 * Gri tonlamalı diziyi min/max kontrast germesiyle [0, 255] aralığına yayar.
 */
export function contrastStretch(gray: Uint8Array): Uint8Array {
  if (gray.length === 0) return new Uint8Array(0);
  let min = 255;
  let max = 0;
  for (let i = 0; i < gray.length; i++) {
    if (gray[i] < min) min = gray[i];
    if (gray[i] > max) max = gray[i];
  }
  const range = max - min;
  if (range <= 0) return new Uint8Array(gray);
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    out[i] = Math.round(((gray[i] - min) * 255) / range);
  }
  return out;
}

/**
 * Otsu yöntemiyle gri tonlamalı piksel dizisi için optimum ikili eşik değerini (0-255) hesaplar.
 * Boş veya tek renkli görüntülerde güvenli varsayılan olarak 128/tek renk değerini döndürür.
 */
export function otsuThreshold(gray: Uint8Array): number {
  const total = gray.length;
  if (total === 0) return 128;

  const hist = new Uint32Array(256);
  for (let i = 0; i < total; i++) {
    hist[gray[i]] += 1;
  }

  let sum = 0;
  for (let t = 0; t < 256; t++) {
    sum += t * hist[t];
  }

  let sumB = 0;
  let wB = 0;
  let maxVariance = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = t;
    }
  }

  // Tek renkli görüntüde varyans 0 kalır; güvenli eşik olarak 140 dön.
  if (maxVariance <= 0) return 140;
  return threshold;
}

/**
 * Görüntüyü en uzun kenarı maxSide olacak biçimde ölçekler (küçükse büyütmez),
 * gri tonlama + kontrast germe + Otsu eşikleme uygulayarak yeni bir canvas döndürür.
 */
export async function preprocessToCanvas(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | File,
  maxSide = 1600
): Promise<HTMLCanvasElement> {
  let drawSource: CanvasImageSource;
  let srcW = 0;
  let srcH = 0;
  let cleanupUrl: string | null = null;

  try {
    if (source instanceof File) {
      cleanupUrl = URL.createObjectURL(source);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Görsel dosyası yüklenemedi.'));
        el.src = cleanupUrl!;
      });
      drawSource = img;
      srcW = img.naturalWidth;
      srcH = img.naturalHeight;
    } else if (source instanceof HTMLVideoElement) {
      drawSource = source;
      srcW = source.videoWidth;
      srcH = source.videoHeight;
    } else if (source instanceof HTMLImageElement) {
      drawSource = source;
      srcW = source.naturalWidth;
      srcH = source.naturalHeight;
    } else {
      drawSource = source;
      srcW = source.width;
      srcH = source.height;
    }

    if (srcW <= 0 || srcH <= 0) {
      throw new Error('Görüntü boyutları okunamadı.');
    }

    const longest = Math.max(srcW, srcH);
    const scale = longest > maxSide ? maxSide / longest : 1;
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Görüntü işleme bağlamı (canvas) oluşturulamadı.');
    }

    ctx.drawImage(drawSource, 0, 0, targetW, targetH);
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    const stretched = contrastStretch(grayscale(imageData.data));
    const threshold = otsuThreshold(stretched);

    const out = imageData.data;
    for (let i = 0; i < stretched.length; i++) {
      const val = stretched[i] >= threshold ? 255 : 0;
      const o = i * 4;
      out[o] = val;
      out[o + 1] = val;
      out[o + 2] = val;
      out[o + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } finally {
    if (cleanupUrl) {
      URL.revokeObjectURL(cleanupUrl);
    }
  }
}

/**
 * Verilen görüntü veya canvas kaynağından tamamen yerel Türkçe OCR yapar.
 */
export async function recognizeImage(
  source: HTMLCanvasElement | File,
  onProgress: (status: string, progress: number) => void
): Promise<OcrResult> {
  const worker = await getOcrWorker(onProgress);
  const processedCanvas =
    source instanceof File ? await preprocessToCanvas(source) : source;
  const result = await worker.recognize(processedCanvas);
  const text = (result.data.text ?? '').normalize('NFC').trim();
  const confidence =
    typeof result.data.confidence === 'number' ? Math.round(result.data.confidence) : 0;
  return { text, confidence };
}
