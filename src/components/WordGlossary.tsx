import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { WordDefinition } from '../lib/types';

interface WordGlossaryProps {
  definition: WordDefinition | null;
  loading: boolean;
  onClose: () => void;
  onLookupWord?: (word: string) => void;
}

export const WordGlossary: React.FC<WordGlossaryProps> = ({
  definition,
  loading,
  onClose,
  onLookupWord,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');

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

  const meanings = definition
    ? definition.meaning
        .split(/\s*;\s*/)
        .map((m) => m.trim())
        .filter(Boolean)
    : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned || !onLookupWord) return;
    onLookupWord(cleaned);
    setQuery('');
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
        aria-label="Kelime Sözlüğü"
        className="w-full max-w-lg rounded-xl border p-6"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
          color: 'var(--re-text)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
              {definition?.sourceLabel
                ? `Kelime Sözlüğü · ${definition.sourceLabel}`
                : definition?.engine === 'local-llm'
                  ? 'Kelime Sözlüğü · Yerel LLM'
                  : 'Kelime Sözlüğü'}
            </p>
            <h2 className="mt-1 text-2xl font-bold break-words">
              {loading ? 'Açıklama hazırlanıyor...' : definition?.word}
            </h2>
            {!loading && definition?.root && (
              <p className="mt-1 text-sm font-medium" style={{ color: 'var(--re-accent)' }}>
                Kök: {definition.root}
              </p>
            )}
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

        {onLookupWord && (
          <form onSubmit={handleSearch} className="mt-4 flex items-center gap-2">
            <label htmlFor="re-modal-dict-search" className="sr-only">
              Başka kelime ara
            </label>
            <input
              id="re-modal-dict-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Başka bir kelime ara..."
              className="min-h-[40px] flex-1 rounded-lg border px-3 py-1.5 text-sm"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            />
            <button
              type="submit"
              aria-label="Kelime ara"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ara</span>
            </button>
          </form>
        )}

        {loading && (
          <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
            Bu kelimenin Türkçe anlamı aranıyor.
          </p>
        )}

        {!loading && definition && (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                Anlamı
              </p>
              {meanings.length <= 1 ? (
                <p
                  className="mt-1 text-lg re-reader-prose"
                  style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                >
                  {definition.meaning}
                </p>
              ) : (
                <ol
                  className="mt-1.5 list-decimal space-y-1.5 pl-5 text-base re-reader-prose"
                  style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                >
                  {meanings.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ol>
              )}
            </div>

            {definition.synonyms && definition.synonyms.length > 0 && (
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                  Eş anlamlı / yakın kelimeler
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {definition.synonyms.map((syn) =>
                    onLookupWord ? (
                      <button
                        key={syn}
                        type="button"
                        onClick={() => onLookupWord(syn)}
                        className="rounded-lg border px-2.5 py-1 text-sm font-medium cursor-pointer transition-colors hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--re-surface)',
                          borderColor: 'var(--re-border)',
                          color: 'var(--re-accent)',
                          fontFamily: 'var(--re-reader-font)',
                        }}
                      >
                        {syn}
                      </button>
                    ) : (
                      <span
                        key={syn}
                        className="rounded-lg border px-2.5 py-1 text-sm font-medium"
                        style={{
                          backgroundColor: 'var(--re-surface)',
                          borderColor: 'var(--re-border)',
                          color: 'var(--re-text)',
                          fontFamily: 'var(--re-reader-font)',
                        }}
                      >
                        {syn}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}

            {definition.example && (
              <div
                className="rounded-lg border p-4"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-border)',
                }}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                  Örnek kullanım
                </p>
                <p
                  className="mt-1 text-base re-reader-prose"
                  style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                >
                  {definition.example}
                </p>
              </div>
            )}

            <p className="pt-1 text-sm" style={{ color: 'var(--re-text-muted)' }}>
              Kapatmak için Esc tuşuna basabilirsin.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
