import React, { useEffect, useRef } from 'react';
import { Volume2, X } from 'lucide-react';
import { WordDefinition } from '../lib/types';

interface WordGlossaryProps {
  definition: WordDefinition | null;
  loading: boolean;
  onClose: () => void;
  onSpeak: (text: string) => void;
  canSpeak: boolean;
  ttsNotice: string | null;
}

export const WordGlossary: React.FC<WordGlossaryProps> = ({
  definition,
  loading,
  onClose,
  onSpeak,
  canSpeak,
  ttsNotice,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!definition && !loading) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      // Basit focus trap
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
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
      prevFocusRef.current?.focus();
    };
  }, [definition, loading, onClose]);

  if (!definition && !loading) return null;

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
        aria-label="Kelime Sözlüğü"
        className="w-full max-w-lg rounded-xl border p-6"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
          color: 'var(--re-text)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
              {definition
                ? definition.engine === 'local-llm'
                  ? 'Kelime Sözlüğü · Yerel LLM bağlı'
                  : 'Kelime Sözlüğü · Kural motoru (önizleme)'
                : 'Kelime Sözlüğü'}
            </p>
            <h2 className="mt-1 text-2xl font-bold">
              {loading ? 'Açıklama hazırlanıyor...' : definition?.word}
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Sözlük penceresini kapat"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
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

        {loading && (
          <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
            Bu kelimenin cümledeki anlamı bulunuyor.
          </p>
        )}

        {!loading && definition && (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                Anlamı
              </p>
              <p
                className="mt-1 text-lg re-reader-prose"
                style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
              >
                {definition.meaning}
              </p>
            </div>

            {definition.example && (
              <div
                className="rounded-lg border p-4"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-border)',
                }}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                  Örnek cümle
                </p>
                <p
                  className="mt-1 text-base re-reader-prose"
                  style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                >
                  {definition.example}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onSpeak(`${definition.word}. ${definition.meaning}`)}
                aria-label="Kelime anlamını dinle"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-base font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--re-accent)',
                  color: 'var(--re-accent-text)',
                }}
              >
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Dinle</span>
              </button>
              <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
                Kapatmak için Esc tuşuna basabilirsin.
              </span>
            </div>

            {ttsNotice && (!canSpeak || ttsNotice.includes('bulunamadı')) && (
              <p
                className="rounded-lg border px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: 'var(--re-warn-bg)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-warn)',
                }}
              >
                {ttsNotice}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
