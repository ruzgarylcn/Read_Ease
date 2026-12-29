import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, RotateCcw } from 'lucide-react';
import { useReadEaseStore } from '../store';
import { generateQuiz } from '../lib/api';

const FACES = [
  { value: 1, label: 'Çok zor', glyph: '😖' },
  { value: 2, label: 'Biraz zor', glyph: '😕' },
  { value: 3, label: 'Orta', glyph: '😐' },
  { value: 4, label: 'İyi', glyph: '🙂' },
  { value: 5, label: 'Çok iyi', glyph: '😄' },
];

export const QuizPanel: React.FC = () => {
  const {
    settings,
    activeTextId,
    activeTextTitle,
    activeTextContent,
    simplification,
    quizData,
    setQuizData,
    recordSession,
    localModelInfo,
    readingState,
    lastSessionSyncNote,
    setActiveView,
  } = useReadEaseStore();

  const [mode, setMode] = useState<'on-test' | 'son-test'>(simplification ? 'son-test' : 'on-test');
  const [sourceMode, setSourceMode] = useState<'orijinal' | 'sade'>(simplification ? 'sade' : 'orijinal');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [satisfaction, setSatisfaction] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const useLocalBackend = settings.preferLocalBackend && localModelInfo.connected;
  const activeEngineLabel = useLocalBackend ? localModelInfo.engineName : 'Kural motoru (önizleme)';

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setAnswers({});
    setSubmitted(false);
    setSavedId(null);
    setSatisfaction(null);
    try {
      const sourceText =
        sourceMode === 'sade' && simplification
          ? simplification.items.map((it) => it.simplified).join(' ')
          : activeTextContent;

      const generated = await generateQuiz({
        text: sourceText,
        textId: activeTextId,
        mode,
        sourceMode,
        backendUrl: settings.backendUrl,
        useLocalBackend,
      });

      if (generated.questions.length === 0) {
        setError('Bu metinden soru üretilemedi. Biraz daha uzun bir metin deneyelim.');
      } else {
        setQuizData(generated);
      }
    } catch {
      setError('Bir şeyler ters gitti, tekrar deneyelim.');
    } finally {
      setLoading(false);
    }
  };

  const correctCount = quizData
    ? quizData.questions.reduce((acc, q, idx) => acc + (answers[idx] === q.answer_index ? 1 : 0), 0)
    : 0;

  const handleSaveSession = async () => {
    if (!quizData) return;
    setSaving(true);
    try {
      const saved = await recordSession({
        mod: quizData.sourceMode,
        seviye: settings.lockedLevel ?? settings.selectedLevel,
        quiz_dogru: correctCount,
        quiz_toplam: quizData.questions.length,
        memnuniyet: satisfaction,
      });
      setSavedId(saved.oturum_id);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {readingState !== 'finished' && (
        <p
          role="status"
          className="rounded-xl border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: 'var(--re-warn-bg)',
            borderColor: 'var(--re-border)',
            color: 'var(--re-warn)',
          }}
        >
          Okuma süresi ölçümü tamamlanmadı; WPM yaklaşık olabilir.
        </p>
      )}

      <section
        className="rounded-xl border p-6"
        style={{
          backgroundColor: 'var(--re-surface)',
          borderColor: 'var(--re-border)',
        }}
      >
        <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
          {activeEngineLabel} · {activeTextTitle}
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Anlama Quizi</h1>
        <p className="mt-2 max-w-[65ch] text-base leading-relaxed" style={{ color: 'var(--re-text-muted)' }}>
          Sorular yalnızca seçili metinden cevaplanabilir. Skorlama tamamen bu cihazda yapılır.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Test Türü</legend>
            <button
              type="button"
              onClick={() => setMode('on-test')}
              className="min-h-[42px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: mode === 'on-test' ? 'var(--re-accent)' : 'var(--re-bg)',
                borderColor: mode === 'on-test' ? 'var(--re-accent)' : 'var(--re-border)',
                color: mode === 'on-test' ? 'var(--re-accent-text)' : 'var(--re-text)',
              }}
              aria-pressed={mode === 'on-test'}
            >
              Ön Test
            </button>
            <button
              type="button"
              onClick={() => setMode('son-test')}
              className="min-h-[42px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: mode === 'son-test' ? 'var(--re-accent)' : 'var(--re-bg)',
                borderColor: mode === 'son-test' ? 'var(--re-accent)' : 'var(--re-border)',
                color: mode === 'son-test' ? 'var(--re-accent-text)' : 'var(--re-text)',
              }}
              aria-pressed={mode === 'son-test'}
            >
              Son Test
            </button>
          </fieldset>

          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Metin Modu</legend>
            <button
              type="button"
              onClick={() => setSourceMode('orijinal')}
              className="min-h-[42px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: sourceMode === 'orijinal' ? 'var(--re-surface-alt)' : 'var(--re-bg)',
                borderColor: sourceMode === 'orijinal' ? 'var(--re-accent)' : 'var(--re-border)',
                color: 'var(--re-text)',
              }}
              aria-pressed={sourceMode === 'orijinal'}
            >
              Orijinal Metin
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('sade')}
              disabled={!simplification}
              className="min-h-[42px] rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
              style={{
                backgroundColor: sourceMode === 'sade' ? 'var(--re-surface-alt)' : 'var(--re-bg)',
                borderColor: sourceMode === 'sade' ? 'var(--re-accent)' : 'var(--re-border)',
                color: 'var(--re-text)',
              }}
              aria-pressed={sourceMode === 'sade'}
            >
              Sade Metin
            </button>
          </fieldset>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-text)',
            }}
          >
            <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loading ? 'Sorular Hazırlanıyor...' : 'Soruları Oluştur'}</span>
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border px-4 py-3 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--re-warn-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-warn)',
            }}
          >
            {error}
          </p>
        )}
      </section>

      {quizData && quizData.questions.length > 0 && (
        <section className="space-y-4" aria-label="Quiz Soruları">
          <div className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
            {quizData.engine === 'local-llm' ? localModelInfo.engineName : 'Kural motoru (önizleme)'} ·{' '}
            {quizData.questionKind === 'fill-in-blank'
              ? 'Boşluk doldurma (önizleme sorusu)'
              : 'Anlama sorusu'}{' '}
            · {quizData.mode === 'on-test' ? 'Ön Test' : 'Son Test'} ·{' '}
            {quizData.sourceMode === 'sade' ? 'Sade Metin' : 'Orijinal Metin'} · {quizData.questions.length} soru
          </div>

          {quizData.questions.map((question, qIdx) => {
            const picked = answers[qIdx];
            const isCorrect = picked === question.answer_index;
            return (
              <fieldset
                key={qIdx}
                className="rounded-xl border p-5"
                style={{
                  backgroundColor: 'var(--re-bg)',
                  borderColor: 'var(--re-border)',
                }}
              >
                <legend
                  className="px-1 text-lg font-bold"
                  style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                >
                  {qIdx + 1}. {question.q}
                </legend>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {question.options.map((opt, oIdx) => {
                    const selected = picked === oIdx;
                    let borderColor = selected ? 'var(--re-accent)' : 'var(--re-border)';
                    let bg = selected ? 'var(--re-surface-alt)' : 'var(--re-surface)';
                    if (submitted) {
                      if (oIdx === question.answer_index) {
                        borderColor = 'var(--re-success)';
                        bg = 'var(--re-surface)';
                      } else if (selected && !isCorrect) {
                        borderColor = 'var(--re-danger)';
                      }
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className="flex min-h-[48px] items-start gap-2.5 rounded-lg border px-4 py-3 text-left text-base leading-snug cursor-pointer disabled:cursor-default"
                        style={{
                          backgroundColor: bg,
                          borderColor,
                          borderWidth: selected || (submitted && oIdx === question.answer_index) ? '2px' : '1px',
                          color: 'var(--re-text)',
                        }}
                        aria-pressed={selected}
                      >
                        <span className="font-bold re-tabular">
                          {['A', 'B', 'C', 'D'][oIdx]}.
                        </span>
                        <span
                          style={{ fontFamily: 'var(--re-reader-font)', lineHeight: 1.7 }}
                        >
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <p
                    className="mt-3 text-sm font-medium leading-relaxed"
                    style={{
                      color: isCorrect ? 'var(--re-success)' : 'var(--re-danger)',
                    }}
                  >
                    {isCorrect ? 'Doğru yanıt.' : 'Bu soruyu tekrar inceleyelim.'}{' '}
                    <span style={{ color: 'var(--re-text-muted)' }}>{question.explanation}</span>
                  </p>
                )}
              </fieldset>
            );
          })}

          {!submitted ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                disabled={Object.keys(answers).length === 0}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg px-6 py-2.5 text-base font-semibold cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--re-accent)',
                  color: 'var(--re-accent-text)',
                }}
              >
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Cevapları Kontrol Et</span>
              </button>
              <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
                İşaretlenen:{' '}
                <span className="re-tabular">
                  {Object.keys(answers).length}/{quizData.questions.length}
                </span>
              </span>
            </div>
          ) : (
            <div
              className="rounded-xl border p-6 space-y-5"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
              }}
            >
              <div>
                <h2 className="text-2xl font-bold re-tabular">
                  Sonuç: {correctCount} / {quizData.questions.length} doğru
                </h2>
                <p className="mt-1 text-base" style={{ color: 'var(--re-text-muted)' }}>
                  Okuma deneyimin nasıldı? İstersen 1 ile 5 arasında puan verip oturumu kaydet.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5" role="group" aria-label="Memnuniyet puanı">
                {FACES.map((f) => {
                  const active = satisfaction === f.value;
                  return (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setSatisfaction(f.value)}
                      aria-label={`${f.value} üzerinden 5: ${f.label}`}
                      className="flex min-h-[64px] min-w-[100px] flex-col items-center justify-center rounded-lg border px-3 py-2 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--re-accent)' : 'var(--re-bg)',
                        borderColor: active ? 'var(--re-accent)' : 'var(--re-border)',
                        color: active ? 'var(--re-accent-text)' : 'var(--re-text)',
                      }}
                      aria-pressed={active}
                    >
                      <span className="text-2xl leading-none" aria-hidden="true">
                        {f.glyph}
                      </span>
                      <span className="mt-1 text-xs font-semibold">
                        {f.label} ({f.value})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {!savedId ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveSession()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--re-accent)',
                      color: 'var(--re-accent-text)',
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saving ? 'Kaydediliyor...' : 'Oturumu Ölçüm Paneline Kaydet'}</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-base font-semibold" style={{ color: 'var(--re-success)' }}>
                      Kaydedildi ({savedId}).
                    </span>
                    {lastSessionSyncNote && (
                      <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
                        {lastSessionSyncNote}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveView('metrics')}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--re-bg)',
                        borderColor: 'var(--re-border)',
                        color: 'var(--re-text)',
                      }}
                    >
                      <span>Ölçüm Paneline Git</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                    setSavedId(null);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-bg)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Tekrar Çöz</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
