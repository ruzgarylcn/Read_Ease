import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  BookOpen,
  FileText,
  Focus,
  Highlighter,
  Layers,
  ListChecks,
  Ruler,
  Upload,
} from 'lucide-react';
import { useReadEaseStore } from '../store';
import { getFontCss } from '../lib/themes';
import { splitPunctuation, syllabifyWord } from '../lib/syllabify';
import { countWords, splitIntoSentences } from '../lib/textUtils';
import { extractTextFromPdf } from '../lib/pdfExtract';
import { defineWord, simplifyText, summarizeText } from '../lib/api';
import { SimplifiedItem, WordDefinition } from '../lib/types';
import { SimplifyPanel } from './SimplifyPanel';
import { TtsPlayer } from './TtsPlayer';
import { WordGlossary } from './WordGlossary';
import { getLocalTurkishVoices, stopAllSpeech } from '../lib/tts';

function renderSyllableWord(token: string, enabled: boolean): React.ReactNode {
  if (!enabled) return token;
  const { leading, word, trailing } = splitPunctuation(token);
  const syllables = syllabifyWord(word);
  if (syllables.length <= 1) return token;

  return (
    <>
      {leading}
      {syllables.map((syl, idx) => (
        <span
          key={idx}
          style={{
            color: idx % 2 === 0 ? 'var(--re-syllable-a)' : 'var(--re-syllable-b)',
          }}
        >
          {syl}
        </span>
      ))}
      {trailing}
    </>
  );
}

export const ReaderView: React.FC = () => {
  const {
    settings,
    updateSettings,
    library,
    activeTextId,
    activeTextTitle,
    activeTextContent,
    selectLibraryText,
    setCustomText,
    simplification,
    setSimplification,
    summary,
    setSummary,
    localModelInfo,
    setActiveView,
  } = useReadEaseStore();

  const [inputOpen, setInputOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Sadeleştirme akışı
  const [simplifying, setSimplifying] = useState(false);
  const [simplifyProgress, setSimplifyProgress] = useState({ current: 0, total: 0 });
  const [streamItems, setStreamItems] = useState<SimplifiedItem[]>([]);
  const [simplifyError, setSimplifyError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Özet durumu
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summarySpeaking, setSummarySpeaking] = useState(false);

  // Sözlük durumu
  const [glossaryDef, setGlossaryDef] = useState<WordDefinition | null>(null);
  const [glossaryLoading, setGlossaryLoading] = useState(false);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  // Okuma cetveli + Odak + TTS vurgu senkronu
  const readerBoxRef = useRef<HTMLDivElement | null>(null);
  const [rulerY, setRulerY] = useState(80);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const [ttsSentenceIdx, setTtsSentenceIdx] = useState<number | null>(null);
  const [ttsWordCharIdx, setTtsWordCharIdx] = useState<number | null>(null);

  const sentences = useMemo(() => splitIntoSentences(activeTextContent), [activeTextContent]);
  const wordCount = useMemo(() => countWords(activeTextContent), [activeTextContent]);
  const readerFontCss = getFontCss(settings.fontFamily);

  const useLocalBackend = settings.preferLocalBackend && localModelInfo.connected;
  const activeEngineLabel = useLocalBackend ? 'Yerel LLM bağlı' : 'Kural motoru (önizleme)';

  // Okuma cetveli için klavye ↑/↓ desteği
  useEffect(() => {
    if (!settings.readingRuler) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setRulerY((y) => y + 32);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setRulerY((y) => Math.max(0, y - 32));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.readingRuler]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfNotice(null);

    const lowerName = file.name.toLocaleLowerCase('tr-TR');
    if (lowerName.endsWith('.txt')) {
      const text = (await file.text()).normalize('NFC');
      setCustomText(file.name.replace(/\.txt$/i, ''), text, true, 'Yüklenen TXT', 'Belge', 'kullanici');
      setInputOpen(false);
    } else if (lowerName.endsWith('.pdf')) {
      setPdfBusy(true);
      try {
        const result = await extractTextFromPdf(file);
        if (result.isScanned) {
          setPdfNotice('Bu PDF taranmış görüntü içeriyor, metni kopyalayıp yapıştırın.');
        } else {
          setCustomText(
            file.name.replace(/\.pdf$/i, ''),
            result.text,
            true,
            `PDF · ${result.pageCount} sayfa`,
            'Belge',
            'kullanici'
          );
          setInputOpen(false);
        }
      } catch {
        setPdfNotice('PDF okunurken bir şeyler ters gitti, metni kopyalayıp yapıştırmayı deneyelim.');
      } finally {
        setPdfBusy(false);
      }
    } else {
      setPdfNotice('Lütfen .txt veya .pdf uzantılı bir dosya seçin.');
    }
    e.target.value = '';
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteBody.trim()) return;
    setCustomText(pasteTitle.trim() || 'Yapıştırılan Metin', pasteBody.trim(), true, 'Yapıştırılan', 'Genel', 'kullanici');
    setPasteTitle('');
    setPasteBody('');
    setInputOpen(false);
  };

  const handleSimplify = async () => {
    if (!activeTextContent.trim()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSimplifyError(null);
    setSimplifying(true);
    setStreamItems([]);
    setSimplifyProgress({ current: 0, total: sentences.length });

    try {
      const result = await simplifyText({
        text: activeTextContent,
        level: settings.lockedLevel ?? settings.selectedLevel,
        qualityMode: settings.qualityMode,
        backendUrl: settings.backendUrl,
        useLocalBackend,
        signal: controller.signal,
        onProgress: (current, total, partial) => {
          setSimplifyProgress({ current, total });
          setStreamItems(partial);
        },
      });
      setSimplification(result);
      setStreamItems(result.items);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setSimplifyError('Bir şeyler ters gitti, tekrar deneyelim.');
      }
    } finally {
      setSimplifying(false);
    }
  };

  const handleCancelSimplify = () => {
    abortRef.current?.abort();
    setSimplifying(false);
  };

  const handleSummarize = async () => {
    if (!activeTextContent.trim()) return;
    setSummaryBusy(true);
    try {
      const source = simplification
        ? simplification.items.map((it) => it.simplified).join(' ')
        : activeTextContent;
      const res = await summarizeText({
        text: source,
        backendUrl: settings.backendUrl,
        useLocalBackend,
      });
      setSummary(res);
    } finally {
      setSummaryBusy(false);
    }
  };

  const speakSingleText = (text: string) => {
    const localVoices = getLocalTurkishVoices();
    if (localVoices.length === 0) {
      setTtsNotice('Bu cihazda yerel Türkçe ses bulunamadı');
      return;
    }
    setTtsNotice(null);
    stopAllSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = localVoices[0].voice;
    utterance.lang = localVoices[0].lang || 'tr-TR';
    utterance.rate = settings.speechRate;
    setSummarySpeaking(true);
    utterance.onend = () => setSummarySpeaking(false);
    utterance.onerror = () => setSummarySpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleWordClick = async (rawToken: string, sentence: string) => {
    const { word } = splitPunctuation(rawToken);
    if (!word) return;
    setGlossaryLoading(true);
    setGlossaryDef(null);
    try {
      const def = await defineWord({
        word,
        sentence,
        backendUrl: settings.backendUrl,
        useLocalBackend,
      });
      setGlossaryDef(def);
    } finally {
      setGlossaryLoading(false);
    }
  };

  const currentHighlightSentence = ttsSentenceIdx ?? activeSentenceIdx;
  const localVoicesAvailable = getLocalTurkishVoices().length > 0;

  return (
    <div className="space-y-8">
      {/* Metin Seçimi ve Giriş Alanı */}
      <section aria-label="Metin Seçimi">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--re-text-muted)' }}>
              {activeEngineLabel} · {wordCount} kelime · {sentences.length} cümle
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl" style={{ textWrap: 'balance' }}>
              {activeTextTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputOpen((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: inputOpen ? 'var(--re-surface-alt)' : 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Metin Yapıştır / Yükle</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('quiz')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text)',
              }}
            >
              <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Soruları Çöz</span>
            </button>
          </div>
        </div>

        {/* Örnek ve Kitaplık Metinleri */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {library.slice(0, 6).map((item) => {
            const selected = item.id === activeTextId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectLibraryText(item.id)}
                className="flex min-h-[74px] flex-col items-start rounded-xl border p-4 text-left cursor-pointer transition-colors"
                style={{
                  backgroundColor: selected ? 'var(--re-surface-alt)' : 'var(--re-surface)',
                  borderColor: selected ? 'var(--re-accent)' : 'var(--re-border)',
                  borderWidth: selected ? '2px' : '1px',
                  color: 'var(--re-text)',
                }}
                aria-pressed={selected}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                  {item.subject} · {item.gradeLabel} · {item.wordCount} kelime
                </span>
                <span className="mt-1 text-base font-bold leading-snug">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Metin Yapıştırma / Dosya Yükleme Formu */}
        {inputOpen && (
          <div
            className="mt-4 rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--re-border)' }}>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-bold">Kendi Metnini Ekle</h2>
              </div>

              <label
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--re-accent)',
                  color: 'var(--re-accent-text)',
                }}
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{pdfBusy ? 'Okunuyor...' : '.txt veya .pdf Seç'}</span>
                <input
                  type="file"
                  accept=".txt,.pdf"
                  onChange={(e) => void handleFileUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {pdfNotice && (
              <p
                role="alert"
                className="mt-4 rounded-lg border px-4 py-3 text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--re-warn-bg)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-warn)',
                }}
              >
                {pdfNotice}
              </p>
            )}

            <form onSubmit={handlePasteSubmit} className="mt-4 space-y-3">
              <label className="block">
                <span className="text-sm font-semibold">Başlık</span>
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="Örnek: Su Döngüsü"
                  className="mt-1 min-h-[44px] w-full rounded-lg border px-3 py-2 text-base"
                  style={{
                    backgroundColor: 'var(--re-bg)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Metin</span>
                <textarea
                  value={pasteBody}
                  onChange={(e) => setPasteBody(e.target.value)}
                  rows={5}
                  placeholder="Okumak istediğin metni buraya yapıştır..."
                  className="mt-1 w-full rounded-lg border p-3 text-base leading-relaxed"
                  style={{
                    backgroundColor: 'var(--re-bg)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text)',
                  }}
                />
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-base font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--re-accent)',
                    color: 'var(--re-accent-text)',
                  }}
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Okuma Alanına Aç</span>
                </button>
                <span className="text-sm" style={{ color: 'var(--re-text-muted)' }}>
                  Metin yalnızca bu cihazda işlenir.
                </span>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Hızlı Disleksi Araç Çubuğu */}
      <section
        aria-label="Hızlı Okuma Araçları"
        className="flex flex-wrap items-center gap-2 border-y py-3"
        style={{ borderColor: 'var(--re-border)' }}
      >
        <button
          type="button"
          onClick={() => updateSettings({ syllableColors: !settings.syllableColors })}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: settings.syllableColors ? 'var(--re-accent)' : 'var(--re-surface)',
            borderColor: settings.syllableColors ? 'var(--re-accent)' : 'var(--re-border)',
            color: settings.syllableColors ? 'var(--re-accent-text)' : 'var(--re-text)',
          }}
          aria-pressed={settings.syllableColors}
        >
          <Highlighter className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Hece Renkleri</span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ readingRuler: !settings.readingRuler })}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: settings.readingRuler ? 'var(--re-accent)' : 'var(--re-surface)',
            borderColor: settings.readingRuler ? 'var(--re-accent)' : 'var(--re-border)',
            color: settings.readingRuler ? 'var(--re-accent-text)' : 'var(--re-text)',
          }}
          aria-pressed={settings.readingRuler}
        >
          <Ruler className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Okuma Cetveli</span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ focusMode: !settings.focusMode })}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: settings.focusMode ? 'var(--re-accent)' : 'var(--re-surface)',
            borderColor: settings.focusMode ? 'var(--re-accent)' : 'var(--re-border)',
            color: settings.focusMode ? 'var(--re-accent-text)' : 'var(--re-text)',
          }}
          aria-pressed={settings.focusMode}
        >
          <Focus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Odak Modu</span>
        </button>

        <span className="ml-auto hidden items-center gap-1.5 text-sm sm:inline-flex" style={{ color: 'var(--re-text-muted)' }}>
          <AlignLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Anlamı için herhangi bir kelimeye tıkla</span>
        </span>
      </section>

      {/* Sesli Okuyucu */}
      <TtsPlayer
        sentences={sentences}
        rate={settings.speechRate}
        onRateChange={(speechRate) => updateSettings({ speechRate })}
        backendUrl={settings.backendUrl}
        piperAvailable={localModelInfo.piperAvailable}
        activeSentenceIndex={ttsSentenceIdx}
        onSentenceChange={setTtsSentenceIdx}
        onWordCharChange={setTtsWordCharIdx}
        onStatusChange={setTtsNotice}
      />

      {/* Disleksi Dostu Okuma Alanı */}
      <section
        aria-label="Okuma Metni"
        ref={readerBoxRef}
        onMouseMove={(e) => {
          if (!settings.readingRuler || !readerBoxRef.current) return;
          const rect = readerBoxRef.current.getBoundingClientRect();
          setRulerY(Math.max(0, e.clientY - rect.top - settings.rulerHeight / 2));
        }}
        className="relative overflow-hidden rounded-xl border p-6 sm:p-10"
        style={{
          backgroundColor: 'var(--re-bg)',
          borderColor: 'var(--re-border)',
        }}
      >
        {settings.readingRuler && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 left-0 z-10 border-y"
            style={{
              top: `${rulerY}px`,
              height: `${settings.rulerHeight}px`,
              backgroundColor: 'var(--re-ruler-bg)',
              borderColor: 'var(--re-ruler-border)',
            }}
          />
        )}

        <div
          className="re-reader-prose relative z-20 mx-auto"
          style={{
            fontFamily: readerFontCss,
            fontSize: `${settings.fontSize}px`,
            lineHeight: settings.lineHeight,
            letterSpacing: `${settings.letterSpacing}em`,
            wordSpacing: `${settings.wordSpacing}em`,
          }}
        >
          {sentences.map((sentence, sIdx) => {
            const isActiveSentence = currentHighlightSentence === sIdx;
            const isTtsSentence = ttsSentenceIdx === sIdx;
            const dim = settings.focusMode && !isActiveSentence;

            let charCursor = 0;
            const tokens = sentence.split(/(\s+)/);

            return (
              <span
                key={sIdx}
                onClick={() => setActiveSentenceIdx(sIdx)}
                className={`${dim ? 're-sentence-dim' : ''} ${
                  isTtsSentence ? 're-sentence-active' : ''
                }`}
              >
                {tokens.map((token, tIdx) => {
                  const startPos = charCursor;
                  charCursor += token.length;
                  if (/^\s+$/.test(token)) {
                    return <React.Fragment key={tIdx}>{token}</React.Fragment>;
                  }
                  const isWordHighlighted =
                    isTtsSentence &&
                    ttsWordCharIdx !== null &&
                    ttsWordCharIdx >= startPos &&
                    ttsWordCharIdx < startPos + token.length;

                  return (
                    <button
                      key={tIdx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveSentenceIdx(sIdx);
                        void handleWordClick(token, sentence);
                      }}
                      className={`re-word-btn ${isWordHighlighted ? 're-word-active' : ''}`}
                      title="Kelime anlamını aç"
                    >
                      {renderSyllableWord(token, settings.syllableColors)}
                    </button>
                  );
                })}{' '}
              </span>
            );
          })}
        </div>

        <div
          className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm"
          style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Font: {settings.fontFamily} · {settings.fontSize}px · Satır {settings.lineHeight.toFixed(1)}
            </span>
          </span>
          <span>
            {settings.readingRuler ? 'Cetveli ↑/↓ ok tuşlarıyla da kaydırabilirsin.' : 'Sola hizalı · 65ch okuma genişliği'}
          </span>
        </div>
      </section>

      {/* Sadeleştirme ve Özet Bölümü */}
      <SimplifyPanel
        selectedLevel={settings.lockedLevel ?? settings.selectedLevel}
        lockedLevel={settings.lockedLevel}
        onLevelChange={(lvl) => updateSettings({ selectedLevel: lvl })}
        onSimplify={() => void handleSimplify()}
        onCancel={handleCancelSimplify}
        simplifying={simplifying}
        progress={simplifyProgress}
        streamItems={streamItems}
        result={simplification}
        error={simplifyError}
        activeEngineLabel={activeEngineLabel}
        summary={summary}
        summaryBusy={summaryBusy}
        summarySpeaking={summarySpeaking}
        onSummarize={() => void handleSummarize()}
        onSpeakSummary={(txt) => speakSingleText(txt)}
        ttsNotice={ttsNotice}
        syllableColors={settings.syllableColors}
        fontCss={readerFontCss}
        fontSize={settings.fontSize}
        lineHeight={settings.lineHeight}
        letterSpacing={settings.letterSpacing}
        wordSpacing={settings.wordSpacing}
        onWordClick={(tok, sent) => void handleWordClick(tok, sent)}
      />

      <WordGlossary
        definition={glossaryDef}
        loading={glossaryLoading}
        onClose={() => {
          setGlossaryDef(null);
          setGlossaryLoading(false);
        }}
        onSpeak={speakSingleText}
        canSpeak={localVoicesAvailable}
        ttsNotice={ttsNotice}
      />
    </div>
  );
};
