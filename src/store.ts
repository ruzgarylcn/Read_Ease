import { create } from 'zustand';
import {
  AppView,
  LibraryText,
  LocalModelInfo,
  QuizData,
  ReaderSettings,
  ReadingSession,
  ReadingState,
  SimplificationResult,
  SimplifyLevel,
  SummaryResult,
} from './lib/types';
import { SAMPLE_TEXTS } from './lib/sampleTexts';
import { countWords } from './lib/textUtils';

const STORAGE_KEY = 'readease_state_v1';
const FONT_MIGRATION_KEY = 'readease_font_tnr_v1';

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'cream',
  fontFamily: 'Times New Roman',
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
// Önceki varsayılanı (OpenDyslexic) taşıyan mevcut oturumları bir kez Times New Roman'a geçir.
if (typeof window !== 'undefined') {
  try {
    if (!window.localStorage.getItem(FONT_MIGRATION_KEY)) {
      if (initialSettings.fontFamily === 'OpenDyslexic') {
        initialSettings.fontFamily = 'Times New Roman';
      }
      window.localStorage.setItem(FONT_MIGRATION_KEY, '1');
    }
  } catch {
    // Depolama erişilemiyorsa varsayılanla devam et
  }
}
const initialLibrary: LibraryText[] =
  Array.isArray(persisted.library) && persisted.library.length > 0
    ? persisted.library
    : SAMPLE_TEXTS;
const initialSessions: ReadingSession[] = Array.isArray(persisted.sessions)
  ? persisted.sessions.map((s) => ({
      ...s,
      olcum_tamam: s.olcum_tamam === 1 ? 1 : 0,
    }))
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
  // Okuma süresi durum makinesi (A4)
  readingState: ReadingState;
  readingSeconds: number;
  completedReadingSeconds: number | null;
  listeningSeconds: number;
  ttsPlaying: boolean;
  localModelInfo: LocalModelInfo;
  teacherUnlocked: boolean;
  lastSessionSyncNote: string | null;
  fontWarning: boolean;

  setActiveView: (view: AppView) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<ReaderSettings>) => void;
  selectLibraryText: (id: string) => void;
  setCustomText: (
    title: string,
    content: string,
    addToLibrary?: boolean,
    gradeLabel?: string,
    subject?: string,
    source?: LibraryText['source']
  ) => void;
  deleteLibraryText: (id: string) => void;
  setSimplification: (res: SimplificationResult | null) => void;
  setSummary: (res: SummaryResult | null) => void;
  setQuizData: (quiz: QuizData | null) => void;
  startReading: () => void;
  finishReading: () => void;
  tickReadingSecond: () => void;
  tickListeningSecond: () => void;
  setTtsPlaying: (playing: boolean) => void;
  resetActiveTimer: () => void;
  recordSession: (payload: {
    mod: 'orijinal' | 'sade';
    seviye: SimplifyLevel;
    quiz_dogru: number;
    quiz_toplam: number;
    memnuniyet: number | null;
  }) => Promise<ReadingSession>;
  setLocalModelInfo: (info: LocalModelInfo) => void;
  setTeacherUnlocked: (unlocked: boolean) => void;
  setFontWarning: (warn: boolean) => void;
  clearAllData: () => Promise<void>;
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
  readingState: 'idle',
  readingSeconds: 0,
  completedReadingSeconds: null,
  listeningSeconds: 0,
  ttsPlaying: false,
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
  lastSessionSyncNote: null,
  fontWarning: false,

  setActiveView: (activeView) => set({ activeView }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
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
      readingState: 'idle',
      readingSeconds: 0,
      completedReadingSeconds: null,
      listeningSeconds: 0,
      lastSessionSyncNote: null,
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
      readingState: 'idle',
      readingSeconds: 0,
      completedReadingSeconds: null,
      listeningSeconds: 0,
      lastSessionSyncNote: null,
    });
  },

  deleteLibraryText: (id) => {
    const st = get();
    const nextLibrary = st.library.filter((t) => t.id !== id);
    const safeLibrary = nextLibrary.length > 0 ? nextLibrary : SAMPLE_TEXTS;
    savePersisted({
      settings: st.settings,
      library: safeLibrary,
      sessions: st.sessions,
    });
    if (st.activeTextId === id) {
      const fallback = safeLibrary[0];
      set({
        library: safeLibrary,
        activeTextId: fallback.id,
        activeTextTitle: fallback.title,
        activeTextContent: fallback.content,
        simplification: null,
        summary: null,
        quizData: null,
        readingState: 'idle',
        readingSeconds: 0,
        completedReadingSeconds: null,
        listeningSeconds: 0,
        lastSessionSyncNote: null,
      });
    } else {
      set({ library: safeLibrary });
    }
  },

  setSimplification: (simplification) => set({ simplification }),
  setSummary: (summary) => set({ summary }),
  setQuizData: (quizData) => set({ quizData }),

  startReading: () => {
    const st = get();
    if (st.readingState === 'finished') {
      set({ readingState: 'reading', readingSeconds: 0, completedReadingSeconds: null });
    } else {
      set({ readingState: 'reading' });
    }
  },

  finishReading: () => {
    const st = get();
    set({
      readingState: 'finished',
      completedReadingSeconds: st.readingSeconds,
    });
  },

  tickReadingSecond: () => {
    set((state) => ({ readingSeconds: state.readingSeconds + 1 }));
  },

  tickListeningSecond: () => {
    set((state) => ({ listeningSeconds: state.listeningSeconds + 1 }));
  },

  setTtsPlaying: (ttsPlaying) => set({ ttsPlaying }),

  resetActiveTimer: () =>
    set({
      readingState: 'idle',
      readingSeconds: 0,
      completedReadingSeconds: null,
      listeningSeconds: 0,
    }),

  recordSession: async ({ mod, seviye, quiz_dogru, quiz_toplam, memnuniyet }) => {
    const state = get();
    const words = countWords(state.activeTextContent);
    const rawSeconds =
      state.completedReadingSeconds !== null ? state.completedReadingSeconds : state.readingSeconds;
    const sureSn = Math.max(1, rawSeconds);
    const wpm = rawSeconds > 0 ? Math.round(words / (sureSn / 60)) : 0;
    const olcumTamam: 0 | 1 = state.readingState === 'finished' ? 1 : 0;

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
      olcum_tamam: olcumTamam,
    };

    const nextSessions = [entry, ...state.sessions];
    savePersisted({
      settings: state.settings,
      library: state.library,
      sessions: nextSessions,
    });

    let syncNote: string | null = null;
    if (state.localModelInfo.connected) {
      try {
        const res = await fetch(`${state.settings.backendUrl.replace(/\/$/, '')}/api/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
        });
        if (res.ok) {
          syncNote = 'Oturum yerel cihaza ve SQLite veritabanına kaydedildi.';
        } else {
          syncNote = 'Yalnızca yerel kayıt (SQLite senkronu başarısız).';
        }
      } catch {
        syncNote = 'Yalnızca yerel kayıt (sunucuya ulaşılamadı).';
      }
    } else {
      syncNote = 'Yalnızca yerel kayıt.';
    }

    set({ sessions: nextSessions, lastSessionSyncNote: syncNote });
    return entry;
  },

  setLocalModelInfo: (localModelInfo) => set({ localModelInfo }),
  setTeacherUnlocked: (teacherUnlocked) => set({ teacherUnlocked }),
  setFontWarning: (fontWarning) => set({ fontWarning }),

  clearAllData: async () => {
    const state = get();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
      // Tüm SW önbelleklerini temizle; SW kaydını kaldırma (uygulama kabuğu çevrimdışı kalmalı).
      if ('caches' in window) {
        try {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((key) => window.caches.delete(key)));
        } catch {
          // Cache temizliği başarısız olursa sessizce devam et
        }
      }
    }

    if (state.localModelInfo.connected) {
      try {
        await fetch(`${state.settings.backendUrl.replace(/\/$/, '')}/api/data`, {
          method: 'DELETE',
        });
      } catch {
        // Arka uç kapalıysa yerel temizlik yeterlidir
      }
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
      readingState: 'idle',
      readingSeconds: 0,
      completedReadingSeconds: null,
      listeningSeconds: 0,
      ttsPlaying: false,
      teacherUnlocked: false,
      lastSessionSyncNote: null,
    });
  },
}));

/**
 * Kişisel veri içermeyen anonim CSV çıktısı üretir (13 kolon).
 * Kolonlar: ogrenci_kodu,oturum_id,tarih,metin_id,mod,seviye,sure_sn,kelime,wpm,quiz_dogru,quiz_toplam,memnuniyet,olcum_tamam
 */
export function buildAnonymousCsv(sessions: ReadingSession[]): string {
  const header =
    'ogrenci_kodu,oturum_id,tarih,metin_id,mod,seviye,sure_sn,kelime,wpm,quiz_dogru,quiz_toplam,memnuniyet,olcum_tamam';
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
      s.olcum_tamam === 1 ? 1 : 0,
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
