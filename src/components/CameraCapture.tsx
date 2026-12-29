import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, ScanText, Upload, X } from 'lucide-react';
import { cancelOcr, preprocessToCanvas, recognizeImage } from '../lib/ocr';
import { LibraryText } from '../lib/types';

type CaptureStep = 'izin' | 'canli' | 'onizleme' | 'ocr' | 'duzenle';

interface CameraCaptureProps {
  open: boolean;
  onClose: () => void;
  onComplete: (payload: {
    title: string;
    text: string;
    source: Extract<LibraryText['source'], 'kamera' | 'gorsel'>;
    gradeLabel: string;
  }) => void;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

function defaultScanTitle(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `Kamera Taraması ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getConfidenceMeta(confidence: number): { label: string; colorVar: string } {
  if (confidence >= 80) {
    return { label: `Yüksek güven (%${confidence})`, colorVar: 'var(--re-success)' };
  }
  if (confidence >= 60) {
    return { label: `Orta güven — kontrol et (%${confidence})`, colorVar: 'var(--re-warn)' };
  }
  return { label: `Düşük güven — metni gözden geçir (%${confidence})`, colorVar: 'var(--re-danger)' };
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  open,
  onClose,
  onComplete,
  returnFocusRef,
}) => {
  const [step, setStep] = useState<CaptureStep>('izin');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originSource, setOriginSource] = useState<'kamera' | 'gorsel'>('kamera');
  const [ocrStatus, setOcrStatus] = useState('Hazırlanıyor');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [resultText, setResultText] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [title, setTitle] = useState(defaultScanTitle);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const ocrActiveRef = useRef<boolean>(false);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const clearPreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  const cleanupAll = useCallback(() => {
    stopCameraTracks();
    clearPreviewUrl();
    canvasRef.current = null;
    if (ocrActiveRef.current) {
      ocrActiveRef.current = false;
    }
    void cancelOcr();
  }, [stopCameraTracks, clearPreviewUrl]);

  const handleClose = useCallback(() => {
    cleanupAll();
    onClose();
  }, [cleanupAll, onClose]);

  const startCamera = useCallback(async () => {
    setErrorMsg(null);
    setStep('izin');

    if (typeof window === 'undefined' || !window.isSecureContext) {
      setErrorMsg(
        'Kamera yalnızca güvenli bağlamda (localhost/HTTPS) çalışır. Aşağıdan fotoğraf dosyası yükleyebilirsin.'
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Bu cihazda kamera bulunamadı. Fotoğraf dosyası yükleyebilirsin.');
      return;
    }

    try {
      stopCameraTracks();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setOriginSource('kamera');
      setStep('canli');
    } catch (err) {
      const name = (err as Error)?.name ?? '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          'Kamera izni verilmedi. Tarayıcı adres çubuğundan izin verebilir veya fotoğraf dosyası yükleyebilirsin.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg('Bu cihazda kamera bulunamadı. Fotoğraf dosyası yükleyebilirsin.');
      } else {
        setErrorMsg('Kamera açılamadı. Fotoğraf dosyası yükleyerek devam edebilirsin.');
      }
    }
  }, [stopCameraTracks]);

  // Modal açıldığında başlat, kapanınca/unmount'ta her şeyi temizle ve odak iade et
  useEffect(() => {
    if (!open) return;

    setTitle(defaultScanTitle());
    setResultText('');
    setConfidence(0);
    setErrorMsg(null);
    setOcrProgress(0);
    setOcrStatus('Hazırlanıyor');
    clearPreviewUrl();
    canvasRef.current = null;
    closeBtnRef.current?.focus();
    void startCamera();

    const prevFocus = returnFocusRef?.current ?? (document.activeElement as HTMLElement | null);

    return () => {
      cleanupAll();
      prevFocus?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Video akışını <video> elemanına bağla
  useEffect(() => {
    if (step === 'canli' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [step]);

  // Focus trap + Esc
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  const setCanvasPreview = (canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas;
    clearPreviewUrl();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreviewUrl(url);
      },
      'image/png'
    );
  };

  const handleSnapPhoto = async () => {
    if (!videoRef.current) return;
    setErrorMsg(null);
    try {
      const processed = await preprocessToCanvas(videoRef.current, 1600);
      stopCameraTracks();
      setOriginSource('kamera');
      setCanvasPreview(processed);
      setStep('onizleme');
    } catch {
      setErrorMsg('Görüntü alınırken bir sorun oluştu. Tekrar deneyin veya dosya yükleyin.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setErrorMsg('Lütfen .jpg, .jpeg, .png veya .webp uzantılı bir görsel seçin.');
      return;
    }
    setErrorMsg(null);
    try {
      stopCameraTracks();
      const processed = await preprocessToCanvas(file, 1600);
      setOriginSource('gorsel');
      setTitle(file.name.replace(/\.[^.]+$/, '') || defaultScanTitle());
      setCanvasPreview(processed);
      setStep('onizleme');
    } catch {
      setErrorMsg('Görsel dosyası okunamadı. Başka bir görsel deneyin.');
    }
  };

  const handleRunOcr = async () => {
    if (!canvasRef.current) return;
    setErrorMsg(null);
    setOcrStatus('OCR motoru yükleniyor');
    setOcrProgress(0);
    setStep('ocr');
    ocrActiveRef.current = true;

    try {
      const res = await recognizeImage(canvasRef.current, (status, prog) => {
        if (!ocrActiveRef.current) return;
        setOcrStatus(status);
        setOcrProgress(Math.round(Math.max(0, Math.min(1, prog)) * 100));
      });
      if (!ocrActiveRef.current) return;
      ocrActiveRef.current = false;
      setResultText(res.text);
      setConfidence(res.confidence);
      setStep('duzenle');
    } catch {
      if (!ocrActiveRef.current) return;
      ocrActiveRef.current = false;
      setErrorMsg('Metin okunamadı. Daha aydınlık ve net bir fotoğraf deneyin.');
      setStep('onizleme');
    }
  };

  const handleCancelOcr = () => {
    ocrActiveRef.current = false;
    void cancelOcr();
    setStep('onizleme');
  };

  const handleConfirm = () => {
    const clean = resultText.trim();
    if (!clean) return;
    onComplete({
      title: title.trim() || defaultScanTitle(),
      text: clean,
      source: originSource,
      gradeLabel: originSource === 'kamera' ? 'Kamera Taraması' : 'Görsel Taraması',
    });
    cleanupAll();
    onClose();
  };

  if (!open) return null;

  const confMeta = getConfidenceMeta(confidence);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Kamerayla Metin Tara (Yerel OCR)"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-y-auto rounded-xl border p-6"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
          color: 'var(--re-text)',
        }}
      >
        <div
          className="flex items-start justify-between gap-4 border-b pb-4"
          style={{ borderColor: 'var(--re-border)' }}
        >
          <div>
            <p className="text-xs font-semibold" style={{ color: 'var(--re-text-muted)' }}>
              Tamamen Yerel OCR · Tesseract.js WASM (Türkçe)
            </p>
            <h2 className="mt-1 text-xl font-bold">Kamerayla Metin Tara</h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleClose}
            aria-label="Kamera tarama penceresini kapat"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kapat</span>
          </button>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-lg border px-4 py-3 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--re-warn-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-warn)',
            }}
          >
            {errorMsg}
          </p>
        )}

        <div className="mt-4 space-y-4">
          {/* Adım 1: İzin / Dosya yükleme alternatifi */}
          {step === 'izin' && (
            <div
              className="rounded-xl border p-5 text-center space-y-4"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
              }}
            >
              <p className="text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
                Basılı metnin fotoğrafını çekmek için kamera izni bekleniyor. İstersen doğrudan
                bilgisayarından veya telefonundan bir görsel yükleyebilirsin.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-bg)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Kamerayı Tekrar Dene</span>
                </button>
                <label
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--re-accent)',
                    color: 'var(--re-accent-text)',
                  }}
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Fotoğraf Dosyası Yükle</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Adım 2: Canlı kamera */}
          {step === 'canli' && (
            <div className="space-y-4">
              <div
                className="overflow-hidden rounded-xl border bg-black"
                style={{ borderColor: 'var(--re-border)' }}
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Kamera görüntüsü"
                  className="max-h-[50vh] w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handleSnapPhoto()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-base font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-accent)',
                    color: 'var(--re-accent-text)',
                  }}
                >
                  <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Fotoğraf Çek</span>
                </button>

                <label
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Görsel Dosyası Seç</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Adım 3: Önizleme (ön işlenmiş) */}
          {step === 'onizleme' && (
            <div className="space-y-4">
              <div
                className="overflow-hidden rounded-xl border p-2"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-border)',
                }}
              >
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Ön işlenmiş metin görüntüsü önizlemesi"
                    className="mx-auto max-h-[46vh] object-contain"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleRunOcr()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-base font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-accent)',
                    color: 'var(--re-accent-text)',
                  }}
                >
                  <ScanText className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Metni Oku</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Yeniden Çek</span>
                </button>
              </div>
            </div>
          )}

          {/* Adım 4: Yerel OCR ilerleme */}
          {step === 'ocr' && (
            <div
              className="rounded-xl border p-6 space-y-4"
              aria-live="polite"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
              }}
            >
              <div className="flex items-center justify-between text-base font-semibold">
                <span>{ocrStatus}...</span>
                <span className="re-tabular">%{ocrProgress}</span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--re-bg)' }}
              >
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${ocrProgress}%`,
                    backgroundColor: 'var(--re-accent)',
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handleCancelOcr}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-danger)',
                  color: 'var(--re-danger)',
                }}
              >
                <span>İptal</span>
              </button>
            </div>
          )}

          {/* Adım 5: Düzenle ve kitaplığa ekle */}
          {step === 'duzenle' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold" style={{ color: confMeta.colorVar }}>
                  {confMeta.label}
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                  Kaynak etiketi: {originSource === 'kamera' ? 'Kamera Taraması' : 'Görsel Taraması'}
                </span>
              </div>

              <label className="block">
                <span className="text-sm font-semibold">Başlık</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold">Çıkarılan Metin (düzenleyebilirsin)</span>
                <textarea
                  value={resultText}
                  onChange={(e) => setResultText(e.target.value)}
                  rows={8}
                  className="mt-1 w-full rounded-lg border p-3 text-base"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                    fontFamily: 'var(--re-reader-font)',
                    lineHeight: 1.7,
                  }}
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!resultText.trim()}
                  onClick={handleConfirm}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-base font-semibold cursor-pointer disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--re-accent)',
                    color: 'var(--re-accent-text)',
                  }}
                >
                  <span>Okuma Alanına Aç</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Yeniden Çek</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <p
          className="mt-5 border-t pt-3 text-xs leading-relaxed"
          style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
        >
          Görüntüler yalnızca bu cihazda işlenir. Hiçbir görüntü kaydedilmez veya dışarı gönderilmez;
          yalnızca metin kitaplığa eklenir.
        </p>
      </div>
    </div>
  );
};
