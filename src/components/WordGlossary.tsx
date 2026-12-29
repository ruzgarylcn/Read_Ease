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
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!definition && !loading) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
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
              <p className="mt-1 text-lg leading-relaxed re-reader-prose">{definition.meaning}</p>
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
                <p className="mt-1 text-base leading-relaxed re-reader-prose">{definition.example}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onSpeak(`${definition.word}. ${definition.meaning}`)}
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

            {!canSpeak && ttsNotice && (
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
