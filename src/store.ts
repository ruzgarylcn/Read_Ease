import { create } from 'zustand';
import {
  AppView,
  LibraryText,
  LocalModelInfo,
  QuizData,
  ReaderSettings,
  ReadingSession,
  SimplificationResult,
  SimplifyLevel,
  SummaryResult,
} from './lib/types';
import { SAMPLE_TEXTS } from './lib/sampleTexts';
import { countWords } from './lib/textUtils';

const STORAGE_KEY = 'readease_state_v1';

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'cream',
  fontFamily: 'OpenDyslexic',
  fontSize: 20,
  lineHeight: 1.7,
  letterSpacing: 0.05,
  wordSpacing: 0.15,
  syllableColors: false,
  readingRuler: false,
  rulerHeight: 46,
  focusMode: false,
  qualityMode: false,
  selectedLevel: 2,
  lockedLevel: null,
  speechRate: 1.0,
  studentCode: 'OGR-01',
  teacherPin: '1234',
  backendUrl: 'http://127.0.0.1:8765',
  preferLocalBackend: false,
};

interface PersistedShape {
  settings: ReaderSettings;
  library: LibraryText[];
  sessions: ReadingSession[];
}

function loadPersisted(): Partial<PersistedShape> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedShape>;
  } catch {
    return {};
  }
}

function savePersisted(data: PersistedShape) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Depolama kotası dolarsa sessizce devam et
  }
}

const persisted = loadPersisted();
const initialSettings: ReaderSettings = {
  ...DEFAULT_SETTINGS,
  ...(persisted.settings ?? {}),
};
const initialLibrary: LibraryText[] =
  Array.isArray(persisted.library) && persisted.library.length > 0
    ? persisted.library
    : SAMPLE_TEXTS;
const initialSessions: ReadingSession[] = Array.isArray(persisted.sessions)
  ? persisted.sessions
  : [];

export interface ReadEaseState {
  activeView: AppView;
  settingsOpen: boolean;
  settings: ReaderSettings;
  library: LibraryText[];
  activeTextId: string;
  activeTextTitle: string;
  activeTextContent: string;
  simplification: SimplificationResult | null;
  summary: SummaryResult | null;
  quizData: QuizData | null;
  sessions: ReadingSession[];
  activeSeconds: number;
  timerRunning: boolean;
  localModelInfo: LocalModelInfo;
  teacherUnlocked: boolean;

  setActiveView: (view: AppView) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<ReaderSettings>) => void;
  selectLibraryText: (id: string) => void;
  setCustomText: (title: string, content: string, addToLibrary?: boolean, gradeLabel?: string, subject?: string, source?: LibraryText['source']) => void;
  deleteLibraryText: (id: string) => void;
  setSimplification: (res: SimplificationResult | null) => void;
  setSummary: (res: SummaryResult | null) => void;
  setQuizData: (quiz: QuizData | null) => void;
  tickActiveSecond: () => void;
  setTimerRunning: (running: boolean) => void;
  resetActiveTimer: () => void;
  recordSession: (payload: {
    mod: 'orijinal' | 'sade';
    seviye: SimplifyLevel;
    quiz_dogru: number;
    quiz_toplam: number;
    memnuniyet: number | null;
  }) => ReadingSession;
  setLocalModelInfo: (info: LocalModelInfo) => void;
  setTeacherUnlocked: (unlocked: boolean) => void;
  clearAllData: () => void;
}

export const useReadEaseStore = create<ReadEaseState>((set, get) => ({
  activeView: 'read',
  settingsOpen: false,
  settings: initialSettings,
  library: initialLibrary,
  activeTextId: initialLibrary[0].id,
  activeTextTitle: initialLibrary[0].title,
  activeTextContent: initialLibrary[0].content,
  simplification: null,
  summary: null,
  quizData: null,
  sessions: initialSessions,
  activeSeconds: 0,
  timerRunning: true,
  localModelInfo: {
    connected: false,
    engineName: 'Kural motoru (önizleme)',
    modelName: 'Bağlı yerel model yok (önizleme kural katmanı)',
    sha256: 'Yerel model bağlandığında gösterilir',
    backendUrl: initialSettings.backendUrl,
    piperAvailable: false,
    ramProfile: '8 GB RAM önerisi: Qwen2.5-3B-Instruct Q4_K_M',
  },
  teacherUnlocked: false,

  setActiveView: (activeView) => set({ activeView }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    // Seviye kilidi açıksa seçili seviyeyi kilitli seviyede tut
    if (next.lockedLevel !== null && partial.selectedLevel !== undefined) {
      next.selectedLevel = next.lockedLevel;
    }
    if (partial.lockedLevel !== undefined && partial.lockedLevel !== null) {
      next.selectedLevel = partial.lockedLevel;
    }
    savePersisted({
      settings: next,
      library: get().library,
      sessions: get().sessions,
    });
    set({ settings: next });
  },

  selectLibraryText: (id) => {
    const item = get().library.find((t) => t.id === id);
    if (!item) return;
    set({
      activeTextId: item.id,
      activeTextTitle: item.title,
      activeTextContent: item.content,
      simplification: null,
      summary: null,
      quizData: null,
      activeSeconds: 0,
    });
  },

  setCustomText: (
    title,
    content,
    addToLibrary = false,
    gradeLabel = 'Özel Metin',
    subject = 'Genel',
    source = 'kullanici'
  ) => {
    const cleanContent = content.trim();
    const id = `text-${Date.now()}`;
    let library = get().library;
    if (addToLibrary && cleanContent) {
      const entry: LibraryText = {
        id,
        title: title.trim() || 'Adsız Metin',
        gradeLabel,
        subject,
        content: cleanContent,
        wordCount: countWords(cleanContent),
        source,
        createdAt: new Date().toISOString(),
      };
      library = [entry, ...library];
      savePersisted({
        settings: get().settings,
        library,
        sessions: get().sessions,
      });
    }
    set({
      library,
      activeTextId: id,
      activeTextTitle: title.trim() || 'Yapıştırılan Metin',
      activeTextContent: cleanContent,
      simplification: null,
      summary: null,
      quizData: null,
      activeSeconds: 0,
    });
  },

  deleteLibraryText: (id) => {
    const nextLibrary = get().library.filter((t) => t.id !== id);
    const safeLibrary = nextLibrary.length > 0 ? nextLibrary : SAMPLE_TEXTS;
    savePersisted({
      settings: get().settings,
      library: safeLibrary,
      sessions: get().sessions,
    });
    set({ library: safeLibrary });
  },

  setSimplification: (simplification) => set({ simplification }),
  setSummary: (summary) => set({ summary }),
  setQuizData: (quizData) => set({ quizData }),
  tickActiveSecond: () => {
    if (get().timerRunning) {
      set((state) => ({ activeSeconds: state.activeSeconds + 1 }));
    }
  },
  setTimerRunning: (timerRunning) => set({ timerRunning }),
  resetActiveTimer: () => set({ activeSeconds: 0 }),

  recordSession: ({ mod, seviye, quiz_dogru, quiz_toplam, memnuniyet }) => {
    const state = get();
    const words = countWords(state.activeTextContent);
    const sureSn = Math.max(1, state.activeSeconds);
    const wpm = Math.round(words / (sureSn / 60));
    const entry: ReadingSession = {
      oturum_id: `OTR-${Date.now().toString(36).toUpperCase()}`,
      ogrenci_kodu: state.settings.studentCode.trim() || 'OGR-01',
      tarih: new Date().toISOString().slice(0, 10),
      metin_id: state.activeTextId,
      metin_baslik: state.activeTextTitle,
      mod,
      seviye,
      sure_sn: sureSn,
      kelime: words,
      wpm,
      quiz_dogru,
      quiz_toplam,
      memnuniyet,
    };
    const nextSessions = [entry, ...state.sessions];
    savePersisted({
      settings: state.settings,
      library: state.library,
      sessions: nextSessions,
    });
    set({ sessions: nextSessions });
    return entry;
  },

  setLocalModelInfo: (localModelInfo) => set({ localModelInfo }),
  setTeacherUnlocked: (teacherUnlocked) => set({ teacherUnlocked }),

  clearAllData: () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    set({
      settings: DEFAULT_SETTINGS,
      library: SAMPLE_TEXTS,
      activeTextId: SAMPLE_TEXTS[0].id,
      activeTextTitle: SAMPLE_TEXTS[0].title,
      activeTextContent: SAMPLE_TEXTS[0].content,
      simplification: null,
      summary: null,
      quizData: null,
      sessions: [],
      activeSeconds: 0,
      teacherUnlocked: false,
    });
  },
}));

/**
 * Kişisel veri içermeyen anonim CSV çıktısı üretir.
 * Kolonlar: ogrenci_kodu, oturum_id, tarih, metin_id, mod, seviye, sure_sn, kelime, wpm, quiz_dogru, quiz_toplam, memnuniyet
 */
export function buildAnonymousCsv(sessions: ReadingSession[]): string {
  const header =
    'ogrenci_kodu,oturum_id,tarih,metin_id,mod,seviye,sure_sn,kelime,wpm,quiz_dogru,quiz_toplam,memnuniyet';
  const rows = sessions.map((s) =>
    [
      csvEscape(s.ogrenci_kodu),
      csvEscape(s.oturum_id),
      csvEscape(s.tarih),
      csvEscape(s.metin_id),
      csvEscape(s.mod),
      s.seviye,
      s.sure_sn,
      s.kelime,
      s.wpm,
      s.quiz_dogru,
      s.quiz_toplam,
      s.memnuniyet ?? '',
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

function csvEscape(val: string): string {
  if (/[",\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function calculateWpm(wordCount: number, activeSeconds: number): number {
  if (wordCount <= 0 || activeSeconds <= 0) return 0;
  return Math.round(wordCount / (activeSeconds / 60));
}
