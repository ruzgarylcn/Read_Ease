import React from 'react';
import {
  BookMarked,
  Lock,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  SimplifiedItem,
  SimplificationResult,
  SimplifyLevel,
  SummaryResult,
} from '../lib/types';
import { splitPunctuation, syllabifyWord } from '../lib/syllabify';

interface SimplifyPanelProps {
  selectedLevel: SimplifyLevel;
  lockedLevel: SimplifyLevel | null;
  onLevelChange: (level: SimplifyLevel) => void;
  onSimplify: () => void;
  onFallbackSimplify: () => void;
  canFallbackToRule: boolean;
  onCancel: () => void;
  simplifying: boolean;
  progress: { current: number; total: number };
  streamItems: SimplifiedItem[];
  result: SimplificationResult | null;
  error: string | null;
  activeEngineLabel: string;
  summary: SummaryResult | null;
  summaryBusy: boolean;
  onSummarize: () => void;
  syllableColors: boolean;
  originalFontCss: string;
  originalFontFamily: string;
  fontCss: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  onWordClick: (word: string, sentence: string) => void;
}

const LEVELS: Array<{ level: SimplifyLevel; label: string; desc: string }> = [
  { level: 1, label: 'Hafif', desc: 'Cümle bölme ve bağlaç sadeleştirme' },
  { level: 2, label: 'Orta', desc: 'Ek olarak günlük eş anlamlı kelimeler' },
  { level: 3, label: 'Güçlü', desc: 'Ek olarak kurallı ve somut ifadeler' },
];

function renderWord(token: string, enabled: boolean): React.ReactNode {
  if (!enabled) return token;
  const { leading, word, trailing } = splitPunctuation(token);
  const syls = syllabifyWord(word);
  if (syls.length <= 1) return token;
  return (
    <>
      {leading}
      {syls.map((s, idx) => (
        <span
          key={idx}
          style={{
            color: idx % 2 === 0 ? 'var(--re-syllable-a)' : 'var(--re-syllable-b)',
          }}
        >
          {s}
        </span>
      ))}
      {trailing}
    </>
  );
}

export const SimplifyPanel: React.FC<SimplifyPanelProps> = ({
  selectedLevel,
  lockedLevel,
  onLevelChange,
  onSimplify,
  onFallbackSimplify,
  canFallbackToRule,
  onCancel,
  simplifying,
  progress,
  streamItems,
  result,
  error,
  activeEngineLabel,
  summary,
  summaryBusy,
  onSummarize,
  syllableColors,
  originalFontCss,
  originalFontFamily,
  fontCss,
  fontFamily,
  fontSize,
  lineHeight,
  letterSpacing,
  wordSpacing,
  onWordClick,
}) => {
  const displayItems = simplifying ? streamItems : result?.items ?? streamItems;
  const pct =
    progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0;

  return (
    <section aria-label="Sadeleştirme ve Özet" className="space-y-6">
      <div
        className="rounded-xl border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--re-surface)',
          borderColor: 'var(--re-border)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
              Aktif motor: {activeEngineLabel}
              {lockedLevel !== null ? ` · Öğretmen kilidi: Seviye ${lockedLevel}` : ''}
            </p>
            <h2 className="mt-1 text-xl font-bold">Metni Sadeleştir ve Özetle</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {simplifying ? (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Sadeleştirmeyi durdur"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-5 py-2 text-base font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-danger)',
                  color: 'var(--re-danger)',
                }}
              >
                <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Durdur</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSimplify}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--re-accent)',
                  color: 'var(--re-accent-text)',
                }}
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sadeleştir</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSummarize}
              disabled={summaryBusy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-base font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-bg)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <BookMarked className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{summaryBusy ? 'Hazırlanıyor...' : 'Özet Çıkar'}</span>
            </button>
          </div>
        </div>

        {/* 3 Seviye Seçici */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3" role="group" aria-label="Sadeleştirme seviyesi">
          {LEVELS.map((lv) => {
            const active = selectedLevel === lv.level;
            const disabled = lockedLevel !== null && lockedLevel !== lv.level;
            return (
              <button
                key={lv.level}
                type="button"
                disabled={disabled}
                onClick={() => onLevelChange(lv.level)}
                className="flex min-h-[64px] flex-col items-start rounded-lg border px-4 py-3 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: active ? 'var(--re-bg)' : 'transparent',
                  borderColor: active ? 'var(--re-accent)' : 'var(--re-border)',
                  borderWidth: active ? '2px' : '1px',
                  color: 'var(--re-text)',
                }}
                aria-pressed={active}
              >
                <span className="inline-flex items-center gap-1.5 text-base font-bold">
                  {disabled && <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>
                    Seviye {lv.level}: {lv.label}
                  </span>
                </span>
                <span className="mt-0.5 text-sm" style={{ color: 'var(--re-text-muted)' }}>
                  {lv.desc}
                </span>
              </button>
            );
          })}
        </div>

        {/* İlerleme Çubuğu */}
        {simplifying && (
          <div className="mt-4" aria-live="polite">
            <div className="flex justify-between text-sm font-semibold">
              <span>Sadeleştirme ilerliyor...</span>
              <span className="re-tabular">
                {progress.current}/{progress.total} ({pct}%)
              </span>
            </div>
            <div
              className="mt-2 h-3 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--re-surface-alt)' }}
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${pct}%`,
                  backgroundColor: 'var(--re-accent)',
                }}
              />
            </div>
          </div>
        )}

        {/* Hata + açık "Kural motoruyla dene" seçeneği (sessiz fallback YOK) */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--re-warn-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-warn)',
            }}
          >
            <span>{error}</span>
            {canFallbackToRule && (
              <button
                type="button"
                onClick={onFallbackSimplify}
                className="min-h-[38px] rounded-lg border px-3.5 py-1.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-accent)',
                  color: 'var(--re-accent)',
                }}
              >
                Kural motoruyla dene
              </button>
            )}
          </div>
        )}

        {/* Uyarılar (ör. kalite modu orijinale dönüş sayısı, tam sadeleştirilemeyen cümle) */}
        {result && result.warnings && result.warnings.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-sm" style={{ color: 'var(--re-text-muted)' }}>
            {result.warnings.map((w, idx) => (
              <li key={idx}>• {w}</li>
            ))}
          </ul>
        )}

        {/* Özet Çıktısı */}
        {summary && summary.summary_sentences.length > 0 && (
          <div
            className="mt-5 rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                  {summary.engine === 'local-llm' ? 'Yerel LLM bağlı' : 'Kural motoru (önizleme)'}
                </p>
                <h3 className="text-lg font-bold">Kısa Özet</h3>
              </div>
            </div>

            <ul
              className="mt-3 list-disc space-y-2 pl-6 re-reader-prose"
              style={{
                fontFamily: fontCss,
                fontSize: `${Math.max(17, fontSize - 1)}px`,
                lineHeight,
                letterSpacing: `${letterSpacing}em`,
                wordSpacing: `${wordSpacing}em`,
              }}
            >
              {summary.summary_sentences.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Orijinal vs Sadeleştirilmiş Yan Yana Karşılaştırma */}
      {displayItems.length > 0 && (
        <div
          className="rounded-xl border p-5 sm:p-6"
          style={{
            backgroundColor: 'var(--re-bg)',
            borderColor: 'var(--re-border)',
          }}
        >
          <div
            className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b pb-3"
            style={{ borderColor: 'var(--re-border)' }}
          >
            <div>
              <h3 className="text-lg font-bold">Cümle Hizalı Karşılaştırma</h3>
              <p className="mt-0.5 text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                Orijinal: {originalFontFamily} · Sadeleştirilmiş: {fontFamily}
              </p>
            </div>
            <span className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
              {result ? `${result.engineLabel} · Seviye ${result.level}` : activeEngineLabel}
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--re-border)' }}>
            {displayItems.map((item, idx) => (
              <div
                key={idx}
                className="grid gap-4 py-4 md:grid-cols-2"
                style={{ borderColor: 'var(--re-border)' }}
              >
                <div>
                  <p className="mb-1 text-xs font-semibold" style={{ color: 'var(--re-text-muted)' }}>
                    Orijinal Cümle {idx + 1}
                  </p>
                  <p
                    className="re-reader-prose"
                    style={{
                      fontFamily: originalFontCss,
                      fontSize: `${Math.max(16, fontSize - 2)}px`,
                      lineHeight,
                      letterSpacing: `${letterSpacing}em`,
                      wordSpacing: `${wordSpacing}em`,
                      color: 'var(--re-text-muted)',
                    }}
                  >
                    {item.original}
                  </p>
                </div>

                <div
                  className="rounded-lg border p-3.5"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                  }}
                >
                  <p className="mb-1 text-xs font-semibold" style={{ color: 'var(--re-accent)' }}>
                    Sadeleştirilmiş Cümle {idx + 1}
                  </p>
                  <p
                    className="re-reader-prose"
                    style={{
                      fontFamily: fontCss,
                      fontSize: `${Math.max(17, fontSize - 1)}px`,
                      lineHeight,
                      letterSpacing: `${letterSpacing}em`,
                      wordSpacing: `${wordSpacing}em`,
                    }}
                  >
                    {item.simplified.split(/(\s+)/).map((tok, tIdx) => {
                      if (/^\s+$/.test(tok)) return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => onWordClick(tok, item.simplified)}
                          className="re-word-btn"
                        >
                          {renderWord(tok, syllableColors)}
                        </button>
                      );
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Metindeki Eş Anlamlı Kelimeler (Tüm metinlerde çevrimdışı sözlük destekli) */}
          {result && result.synonyms && result.synonyms.length > 0 && (
            <div className="mt-6 border-t pt-5" style={{ borderColor: 'var(--re-border)' }}>
              <h4 className="text-base font-bold">Metindeki Eş Anlamlı Kelimeler</h4>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {result.synonyms.map((s) => (
                  <div
                    key={`${s.word}-${s.root}`}
                    className="rounded-lg border p-3.5"
                    style={{
                      backgroundColor: 'var(--re-surface)',
                      borderColor: 'var(--re-border)',
                    }}
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <button
                        type="button"
                        onClick={() => onWordClick(s.root, '')}
                        className="text-base font-bold cursor-pointer hover:underline text-left"
                        style={{ color: 'var(--re-text)', fontFamily: fontCss }}
                      >
                        {s.word}
                      </button>
                      {s.root !== s.word.toLocaleLowerCase('tr-TR') && (
                        <span className="text-xs" style={{ color: 'var(--re-text-muted)' }}>
                          ({s.root})
                        </span>
                      )}
                    </div>
                    <p
                      className="mt-1 text-sm leading-relaxed"
                      style={{ color: 'var(--re-accent)', fontFamily: fontCss }}
                    >
                      {s.synonyms.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metin Sözlüğü (Çevrimdışı sözlük + temel kavramlar) */}
          {result && result.glossary.length > 0 && (
            <div className="mt-6 border-t pt-5" style={{ borderColor: 'var(--re-border)' }}>
              <h4 className="text-base font-bold">Metin Sözlüğü</h4>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {result.glossary.map((g) => (
                  <div
                    key={g.term}
                    className="rounded-lg border p-3.5"
                    style={{
                      backgroundColor: 'var(--re-surface)',
                      borderColor: 'var(--re-border)',
                    }}
                  >
                    <dt className="text-base font-bold" style={{ fontFamily: fontCss }}>
                      <button
                        type="button"
                        onClick={() => onWordClick(g.term, '')}
                        className="cursor-pointer hover:underline text-left"
                      >
                        {g.term}
                      </button>
                    </dt>
                    <dd
                      className="mt-1 text-sm leading-relaxed"
                      style={{ color: 'var(--re-text-muted)', fontFamily: fontCss }}
                    >
                      {g.meaning}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
