import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  FileText,
  Focus,
  Highlighter,
  Layers,
  Play,
  Ruler,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { calculateWpm, useReadEaseStore } from '../store';
import { DYSLEXIA_FONT_CSS, getFontCss } from '../lib/themes';
import { splitPunctuation, syllabifyWord } from '../lib/syllabify';
import { countWords, splitIntoParagraphSentences } from '../lib/textUtils';
import { extractTextFromPdf } from '../lib/pdfExtract';
import { defineWord, LocalLlmError, simplifyText, summarizeText } from '../lib/api';
import { loadTurkishDictionary } from '../lib/turkishDict';
import { SimplifiedItem, WordDefinition } from '../lib/types';
import { SimplifyPanel } from './SimplifyPanel';
import { WordGlossary } from './WordGlossary';
import { CameraCapture } from './CameraCapture';
import { SessionSaveDialog, SessionSavePayload } from './SessionSaveDialog';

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

function formatShortTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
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
    deleteLibraryText,
    simplification,
    setSimplification,
    summary,
    setSummary,
    localModelInfo,
    readingState,
    readingSeconds,
    completedReadingSeconds,
    startReading,
    finishReading,
    recordSession,
    lastSessionSyncNote,
    setActiveView,
  } = useReadEaseStore();

  const [inputOpen, setInputOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraBtnRef = useRef<HTMLButtonElement | null>(null);
  const saveBtnRef = useRef<HTMLButtonElement | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Klavye-only sözlük araması (C3)
  const [lookupTerm, setLookupTerm] = useState('');

  // Sadeleştirme akışı
  const [simplifying, setSimplifying] = useState(false);
  const [simplifyProgress, setSimplifyProgress] = useState({ current: 0, total: 0 });
  const [streamItems, setStreamItems] = useState<SimplifiedItem[]>([]);
  const [simplifyError, setSimplifyError] = useState<string | null>(null);
  const [canFallbackToRule, setCanFallbackToRule] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Özet durumu
  const [summaryBusy, setSummaryBusy] = useState(false);

  // Sözlük durumu
  const [glossaryDef, setGlossaryDef] = useState<WordDefinition | null>(null);
  const [glossaryLoading, setGlossaryLoading] = useState(false);

  // Okuma cetveli + Odak + Roving Focus (C3)
  const readerBoxRef = useRef<HTMLDivElement | null>(null);
  const [rulerY, setRulerY] = useState(80);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const [focusedWordBySentence, setFocusedWordBySentence] = useState<Record<number, number>>({});

  const { paragraphs, allSentences: sentences } = useMemo(
    () => splitIntoParagraphSentences(activeTextContent),
    [activeTextContent]
  );
  const originalFontCss = getFontCss(settings.fontFamily);
  const isSimplifiedView = Boolean(simplification) || streamItems.length > 0;
  const activeReaderFontId = isSimplifiedView ? 'OpenDyslexic' : settings.fontFamily;
  const readerFontCss = isSimplifiedView ? DYSLEXIA_FONT_CSS : 'var(--re-original-font)';

  // Aktif metin değiştiğinde önceki akış öğelerini ve kayıt durumunu temizle.
  useEffect(() => {
    setStreamItems([]);
    setSimplifyError(null);
    setCanFallbackToRule(false);
    setSavedSessionId(null);
    setSaveDialogOpen(false);
  }, [activeTextId]);

  // Çevrimdışı Türkçe sözlüğü arka planda önbelleğe al (ilk tıklama anlık açılır)
  useEffect(() => {
    void loadTurkishDictionary();
  }, []);

  const useLocalBackend = settings.preferLocalBackend && localModelInfo.connected;
  const activeEngineLabel = useLocalBackend ? localModelInfo.engineName : 'Kural motoru (önizleme)';

  // Okuma cetveli için klavye ↑/↓ desteği (metin kutularındayken devre dışı)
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
    setCustomText(
      pasteTitle.trim() || 'Yapıştırılan Metin',
      pasteBody.trim(),
      true,
      'Yapıştırılan',
      'Genel',
      'kullanici'
    );
    setPasteTitle('');
    setPasteBody('');
    setInputOpen(false);
  };

  const runSimplify = async (forceRuleEngine = false) => {
    if (!activeTextContent.trim()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const targetLocal = forceRuleEngine ? false : useLocalBackend;
    setSimplifyError(null);
    setCanFallbackToRule(false);
    setSimplifying(true);
    setStreamItems([]);
    setSimplifyProgress({ current: 0, total: targetLocal ? 1 : sentences.length });

    try {
      const result = await simplifyText({
        text: activeTextContent,
        level: settings.selectedLevel,
        qualityMode: settings.qualityMode,
        backendUrl: settings.backendUrl,
        useLocalBackend: targetLocal,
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
        if (err instanceof LocalLlmError) {
          setSimplifyError(err.message);
          setCanFallbackToRule(true);
        } else {
          setSimplifyError('Bir şeyler ters gitti, tekrar deneyelim.');
        }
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

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = lookupTerm.trim();
    if (!term) return;
    const contextSentence = sentences[activeSentenceIdx] ?? activeTextContent.slice(0, 200);
    void handleWordClick(term, contextSentence);
  };

  const handleSentenceKeyDown = (
    e: React.KeyboardEvent<HTMLSpanElement>,
    sIdx: number,
    sentence: string,
    wordTokens: string[]
  ) => {
    if (wordTokens.length === 0) return;
    const currentIdx = focusedWordBySentence[sIdx] ?? 0;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveSentenceIdx(sIdx);
      setFocusedWordBySentence((prev) => ({
        ...prev,
        [sIdx]: Math.min(wordTokens.length - 1, currentIdx + 1),
      }));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveSentenceIdx(sIdx);
      setFocusedWordBySentence((prev) => ({
        ...prev,
        [sIdx]: Math.max(0, currentIdx - 1),
      }));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveSentenceIdx(sIdx);
      void handleWordClick(wordTokens[currentIdx], sentence);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setFocusedWordBySentence((prev) => {
        const next = { ...prev };
        delete next[sIdx];
        return next;
      });
    }
  };

  const currentHighlightSentence = activeSentenceIdx;
  const shownSeconds =
    readingState === 'finished' && completedReadingSeconds !== null
      ? completedReadingSeconds
      : readingSeconds;

  const activeWordCount = countWords(activeTextContent);
  const saveDurationSeconds = completedReadingSeconds ?? 0;
  const saveWpm = calculateWpm(activeWordCount, saveDurationSeconds);
  const saveDisabledReason =
    completedReadingSeconds === null || completedReadingSeconds <= 0
      ? 'Ölçüm süresi yok; önce okumayı tamamlayın.'
      : !activeTextContent.trim()
        ? 'Kaydedilecek metin yok.'
        : null;
  const canOpenSave = saveDisabledReason === null && savedSessionId === null;

  const handleSaveSession = async (payload: SessionSavePayload) => {
    const entry = await recordSession(payload);
    setSavedSessionId(entry.oturum_id);
    setSaveDialogOpen(false);
  };

  const handleRestartReading = () => {
    setSavedSessionId(null);
    startReading();
  };

  const renderReadingControls = (isPrimaryTop = false) => (
    <div className="flex flex-wrap items-center gap-3">
      {readingState === 'idle' && (
        <button
          type="button"
          onClick={handleRestartReading}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--re-accent)',
            color: 'var(--re-accent-text)',
          }}
        >
          <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Okumayı Başlat</span>
        </button>
      )}

      {readingState === 'reading' && (
        <>
          <button
            type="button"
            onClick={finishReading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-success)',
              color: '#FFFFFF',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Okumayı Bitir</span>
          </button>
          <span className="text-sm font-semibold re-tabular" style={{ color: 'var(--re-text-muted)' }}>
            Okuma süresi: {formatShortTime(shownSeconds)}
          </span>
        </>
      )}

      {readingState === 'finished' && (
        <>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: 'var(--re-success)' }}>
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="re-tabular">Ölçüm tamamlandı: {formatShortTime(shownSeconds)}</span>
          </span>
          <button
            type="button"
            onClick={handleRestartReading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <span>Yeniden Ölç</span>
          </button>
          <button
            ref={isPrimaryTop ? saveBtnRef : undefined}
            type="button"
            disabled={!canOpenSave}
            onClick={() => setSaveDialogOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-text)',
            }}
          >
            <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Oturumu Kaydet</span>
          </button>
          {saveDisabledReason && (
            <span className="text-xs font-medium" style={{ color: 'var(--re-warn)' }}>
              {saveDisabledReason}
            </span>
          )}
          {savedSessionId && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--re-success)' }}>
                Kaydedildi ({savedSessionId})
              </span>
              {lastSessionSyncNote && (
                <span className="text-xs" style={{ color: 'var(--re-text-muted)' }}>
                  {lastSessionSyncNote}
                </span>
              )}
              <button
                type="button"
                onClick={() => setActiveView('metrics')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-accent)',
                  color: 'var(--re-accent)',
                }}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ölçüm Paneline Git</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Metin Seçimi ve Giriş Alanı */}
      <section aria-label="Metin Seçimi">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl" style={{ textWrap: 'balance' }}>
              {activeTextTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {renderReadingControls(true)}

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
          </div>
        </div>

        {/* Örnek ve Kitaplık Metinleri */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {library.map((item) => {
            const selected = item.id === activeTextId;
            const canDelete = item.source !== 'ornek';
            return (
              <div
                key={item.id}
                className="relative flex min-h-[74px] items-stretch rounded-xl border transition-colors"
                style={{
                  backgroundColor: selected ? 'var(--re-surface-alt)' : 'var(--re-surface)',
                  borderColor: selected ? 'var(--re-accent)' : 'var(--re-border)',
                  borderWidth: selected ? '2px' : '1px',
                  color: 'var(--re-text)',
                }}
              >
                <button
                  type="button"
                  onClick={() => selectLibraryText(item.id)}
                  className="flex flex-1 flex-col items-start p-4 text-left cursor-pointer min-w-0"
                  aria-pressed={selected}
                >
                  <span className="text-xs font-medium" style={{ color: 'var(--re-text-muted)' }}>
                    {item.subject} · {item.gradeLabel} · {item.wordCount} kelime
                    {item.source === 'kamera'
                      ? ' · Kamera'
                      : item.source === 'gorsel'
                        ? ' · Görsel'
                        : item.source === 'kullanici'
                          ? ' · Yapıştırılan'
                          : ''}
                  </span>
                  <span className="mt-1 text-base font-bold leading-snug break-words">{item.title}</span>
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteLibraryText(item.id);
                    }}
                    aria-label={`${item.title} metnini sil`}
                    title="Metni sil"
                    className="flex shrink-0 items-center justify-center border-l px-3 text-sm font-semibold cursor-pointer rounded-r-xl transition-colors hover:opacity-80"
                    style={{
                      borderColor: 'var(--re-border)',
                      color: 'var(--re-warn)',
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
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
            <div
              className="flex flex-wrap items-center justify-between gap-4 border-b pb-4"
              style={{ borderColor: 'var(--re-border)' }}
            >
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-bold">Kendi Metnini Ekle</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--re-bg)',
                    borderColor: 'var(--re-accent)',
                    color: 'var(--re-accent)',
                  }}
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Kamerayla Tara</span>
                </button>

                <label
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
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

      {/* Hızlı Disleksi Araç Çubuğu + Klavye Sözlük Girişi */}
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

        <button
          ref={cameraBtnRef}
          type="button"
          onClick={() => setCameraOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--re-surface)',
            borderColor: 'var(--re-accent)',
            color: 'var(--re-accent)',
          }}
        >
          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Kamerayla Tara</span>
        </button>

        <form onSubmit={handleLookupSubmit} className="ml-auto flex items-center gap-2">
          <label htmlFor="re-dict-lookup" className="sr-only">
            Sözlükte kelime ara
          </label>
          <input
            id="re-dict-lookup"
            type="text"
            value={lookupTerm}
            onChange={(e) => setLookupTerm(e.target.value)}
            placeholder="Sözlükte kelime ara..."
            className="min-h-[40px] w-44 rounded-lg border px-3 py-1.5 text-sm sm:w-52"
            style={{
              backgroundColor: 'var(--re-bg)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          />
          <button
            type="submit"
            aria-label="Kelime anlamını sözlükte ara"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text)',
            }}
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sözlük</span>
          </button>
        </form>
      </section>

      {/* Disleksi Dostu Okuma Alanı (Paragraf koruma + Roving focus) */}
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
          className="re-reader-prose relative z-20 mx-auto space-y-6"
          style={{
            fontFamily: readerFontCss,
            fontSize: `${settings.fontSize}px`,
            lineHeight: settings.lineHeight,
            letterSpacing: `${settings.letterSpacing}em`,
            wordSpacing: `${settings.wordSpacing}em`,
          }}
        >
          {paragraphs.map((para) => (
            <p key={para.paragraphIndex} className="m-0">
              {para.sentences.map((sentence, localIdx) => {
                const sIdx = para.startSentenceIndex + localIdx;
                const isActiveSentence = currentHighlightSentence === sIdx;
                const dim = settings.focusMode && !isActiveSentence;

                const parts = sentence.split(/(\s+)/);
                const wordTokens = parts.filter((tok) => !/^\s+$/.test(tok) && tok.length > 0);
                const rovingIdx = focusedWordBySentence[sIdx];
                let wordCounter = -1;

                return (
                  <span
                    key={sIdx}
                    role="group"
                    tabIndex={0}
                    aria-label={`Cümle ${sIdx + 1}`}
                    onFocus={() => setActiveSentenceIdx(sIdx)}
                    onClick={() => setActiveSentenceIdx(sIdx)}
                    onKeyDown={(e) => handleSentenceKeyDown(e, sIdx, sentence, wordTokens)}
                    className={`rounded-md ${dim ? 're-sentence-dim' : ''}`}
                  >
                    {parts.map((token, tIdx) => {
                      if (/^\s+$/.test(token)) {
                        return <React.Fragment key={tIdx}>{token}</React.Fragment>;
                      }
                      wordCounter += 1;
                      const isRovingSelected = rovingIdx === wordCounter;

                      return (
                        <button
                          key={tIdx}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveSentenceIdx(sIdx);
                            void handleWordClick(token, sentence);
                          }}
                          className="re-word-btn"
                          style={
                            isRovingSelected
                              ? {
                                  outline: '2px solid var(--re-focus)',
                                  outlineOffset: '1px',
                                  borderRadius: '4px',
                                }
                              : undefined
                          }
                          title="Kelime anlamını aç"
                        >
                          {renderSyllableWord(token, settings.syllableColors)}
                        </button>
                      );
                    })}{' '}
                  </span>
                );
              })}
            </p>
          ))}
        </div>

        <div
          className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-4 text-sm"
          style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Font: {activeReaderFontId} · {settings.fontSize}px · Cümlede ←/→ kelime, Enter sözlük
            </span>
          </span>
          {renderReadingControls()}
        </div>
      </section>

      {/* Sadeleştirme ve Özet Bölümü */}
      <SimplifyPanel
        selectedLevel={settings.selectedLevel}
        onLevelChange={(lvl) => updateSettings({ selectedLevel: lvl })}
        onSimplify={() => void runSimplify(false)}
        onFallbackSimplify={() => void runSimplify(true)}
        canFallbackToRule={canFallbackToRule}
        onCancel={handleCancelSimplify}
        simplifying={simplifying}
        progress={simplifyProgress}
        streamItems={streamItems}
        result={simplification}
        error={simplifyError}
        activeEngineLabel={activeEngineLabel}
        summary={summary}
        summaryBusy={summaryBusy}
        onSummarize={() => void handleSummarize()}
        syllableColors={settings.syllableColors}
        originalFontCss={originalFontCss}
        originalFontFamily={settings.fontFamily}
        fontCss={DYSLEXIA_FONT_CSS}
        fontFamily="OpenDyslexic"
        fontSize={settings.fontSize}
        lineHeight={settings.lineHeight}
        letterSpacing={settings.letterSpacing}
        wordSpacing={settings.wordSpacing}
        onWordClick={(tok, sent) => void handleWordClick(tok, sent)}
      />

      <WordGlossary
        definition={glossaryDef}
        loading={glossaryLoading}
        onLookupWord={(term) => {
          const contextSentence = sentences[activeSentenceIdx] ?? '';
          void handleWordClick(term, contextSentence);
        }}
        onClose={() => {
          setGlossaryDef(null);
          setGlossaryLoading(false);
        }}
      />

      <CameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        returnFocusRef={cameraBtnRef}
        onComplete={({ title, text, source, gradeLabel }) => {
          setCustomText(title, text, true, gradeLabel, 'Belge', source);
          setInputOpen(false);
        }}
      />

      <SessionSaveDialog
        open={saveDialogOpen}
        title={activeTextTitle}
        wordCount={activeWordCount}
        durationSeconds={saveDurationSeconds}
        wpm={saveWpm}
        defaultMode={simplification ? 'sade' : 'orijinal'}
        selectedLevel={settings.selectedLevel}
        onSave={handleSaveSession}
        onClose={() => setSaveDialogOpen(false)}
        returnFocusRef={saveBtnRef}
      />
    </div>
  );
};
