import React, { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { SimplifyLevel } from '../lib/types';

export interface SessionSavePayload {
  mod: 'orijinal' | 'sade';
  seviye: SimplifyLevel;
  quiz_dogru: number | null;
  quiz_toplam: number | null;
  memnuniyet: number | null;
}

interface SessionSaveDialogProps {
  open: boolean;
  title: string;
  wordCount: number;
  durationSeconds: number;
  wpm: number;
  defaultMode: 'orijinal' | 'sade';
  selectedLevel: SimplifyLevel;
  onSave: (payload: SessionSavePayload) => Promise<void>;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

const SATISFACTION_OPTIONS: Array<{ value: number; emoji: string; label: string }> = [
  { value: 1, emoji: '😖', label: 'Çok zor' },
  { value: 2, emoji: '😕', label: 'Biraz zor' },
  { value: 3, emoji: '😐', label: 'Orta' },
  { value: 4, emoji: '🙂', label: 'İyi' },
  { value: 5, emoji: '😄', label: 'Çok iyi' },
];

function formatMmSs(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const SessionSaveDialog: React.FC<SessionSaveDialogProps> = ({
  open,
  title,
  wordCount,
  durationSeconds,
  wpm,
  defaultMode,
  selectedLevel,
  onSave,
  onClose,
  returnFocusRef,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [mod, setMod] = useState<'orijinal' | 'sade'>(defaultMode);
  const [dogruRaw, setDogruRaw] = useState('');
  const [toplamRaw, setToplamRaw] = useState('');
  const [memnuniyet, setMemnuniyet] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Diyalog her açıldığında varsayılan değerleri sıfırla
  useEffect(() => {
    if (!open) return;
    setMod(defaultMode);
    setDogruRaw('');
    setToplamRaw('');
    setMemnuniyet(null);
    setSaving(false);
  }, [open, defaultMode]);

  // Focus trap, Esc ile kapatma ve odak iadesi
  useEffect(() => {
    if (!open) return;
    const prevFocus = returnFocusRef?.current ?? (document.activeElement as HTMLElement | null);
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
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

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prevFocus?.focus();
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;

  // İsteğe bağlı kâğıt test doğrulaması
  let validationError: string | null = null;
  let parsedDogru: number | null = null;
  let parsedToplam: number | null = null;

  const dTrim = dogruRaw.trim();
  const tTrim = toplamRaw.trim();

  if (dTrim !== '' || tTrim !== '') {
    if (tTrim === '') {
      validationError = 'Doğru sayısı girildiğinde toplam soru sayısı da girilmelidir.';
    } else if (!/^\d+$/.test(tTrim)) {
      validationError = 'Toplam soru sayısı 0 ile 20 arasında bir tam sayı olmalıdır.';
    } else {
      const tVal = Number(tTrim);
      if (!Number.isInteger(tVal) || tVal < 0 || tVal > 20) {
        validationError = 'Toplam soru sayısı 0 ile 20 arasında bir tam sayı olmalıdır.';
      } else if (dTrim === '') {
        validationError = 'Toplam soru sayısı girildiğinde doğru sayısı da girilmelidir.';
      } else if (!/^\d+$/.test(dTrim)) {
        validationError = 'Doğru sayısı 0 ile toplam soru sayısı arasında bir tam sayı olmalıdır.';
      } else {
        const dVal = Number(dTrim);
        if (!Number.isInteger(dVal) || dVal < 0 || dVal > tVal) {
          validationError = `Doğru sayısı 0 ile ${tVal} arasında olmalıdır.`;
        } else {
          parsedDogru = dVal;
          parsedToplam = tVal;
        }
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validationError || saving) return;
    setSaving(true);
    try {
      await onSave({
        mod,
        seviye: selectedLevel,
        quiz_dogru: parsedDogru,
        quiz_toplam: parsedToplam,
        memnuniyet,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.35)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Okuma Oturumunu Kaydet"
        className="w-full max-w-xl rounded-xl border p-6 max-h-[90vh] overflow-y-auto"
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
          <h2 className="text-xl font-bold">Okuma Oturumunu Kaydet</h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Kaydet penceresini kapat"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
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

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-5">
          {/* a) Özet satırı (salt okunur) */}
          <div
            className="rounded-lg border p-4 text-sm"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
            }}
          >
            <p className="font-bold">{title}</p>
            <p className="mt-1 re-tabular" style={{ color: 'var(--re-text-muted)' }}>
              {wordCount} kelime · Süre: {formatMmSs(durationSeconds)} · Hız: {wpm} DKS
            </p>
          </div>

          {/* b) Okuma modu */}
          <fieldset>
            <legend className="text-sm font-bold">Okuma modu</legend>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={mod === 'orijinal'}
                onClick={() => setMod('orijinal')}
                className="min-h-[44px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: mod === 'orijinal' ? 'var(--re-accent)' : 'var(--re-surface)',
                  borderColor: mod === 'orijinal' ? 'var(--re-accent)' : 'var(--re-border)',
                  color: mod === 'orijinal' ? 'var(--re-accent-text)' : 'var(--re-text)',
                }}
              >
                Orijinal
              </button>
              <button
                type="button"
                aria-pressed={mod === 'sade'}
                onClick={() => setMod('sade')}
                className="min-h-[44px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: mod === 'sade' ? 'var(--re-accent)' : 'var(--re-surface)',
                  borderColor: mod === 'sade' ? 'var(--re-accent)' : 'var(--re-border)',
                  color: mod === 'sade' ? 'var(--re-accent-text)' : 'var(--re-text)',
                }}
              >
                Sadeleştirilmiş
              </button>
            </div>
            {mod === 'sade' && (
              <p className="mt-2 text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                Seviye {selectedLevel} (salt okunur)
              </p>
            )}
          </fieldset>

          {/* c) Anlama testi (kâğıt) — isteğe bağlı */}
          <fieldset>
            <legend className="text-sm font-bold">Anlama testi (kâğıt) — isteğe bağlı</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                  Doğru
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={20}
                  step={1}
                  value={dogruRaw}
                  onChange={(e) => setDogruRaw(e.target.value)}
                  placeholder="Boş bırakılabilir"
                  className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: validationError ? 'var(--re-danger)' : 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                  Toplam
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={20}
                  step={1}
                  value={toplamRaw}
                  onChange={(e) => setToplamRaw(e.target.value)}
                  placeholder="0–20"
                  className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: validationError ? 'var(--re-danger)' : 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                />
              </label>
            </div>
            {validationError && (
              <p role="alert" className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--re-danger)' }}>
                {validationError}
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
              Uygulama içi quiz yoktur. Kâğıt üzerinde uyguladığınız anlama sorularının sonucunu buraya girebilirsiniz.
            </p>
          </fieldset>

          {/* d) 1–5 memnuniyet */}
          <fieldset>
            <legend className="text-sm font-bold">Okuma deneyimin nasıldı?</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {SATISFACTION_OPTIONS.map((opt) => {
                const active = memnuniyet === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={`${opt.value} üzerinden 5: ${opt.label}`}
                    aria-pressed={active}
                    onClick={() => setMemnuniyet(active ? null : opt.value)}
                    className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--re-accent)' : 'var(--re-surface)',
                      borderColor: active ? 'var(--re-accent)' : 'var(--re-border)',
                      color: active ? 'var(--re-accent-text)' : 'var(--re-text)',
                    }}
                  >
                    <span className="text-lg leading-none" aria-hidden="true">
                      {opt.emoji}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4" style={{ borderColor: 'var(--re-border)' }}>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Vazgeç</span>
            </button>
            <button
              type="submit"
              disabled={Boolean(validationError) || saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: 'var(--re-accent)',
                color: 'var(--re-accent-text)',
              }}
            >
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{saving ? 'Kaydediliyor...' : 'Kaydet'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
