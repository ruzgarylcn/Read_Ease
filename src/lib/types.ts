export type ThemeId = 'cream' | 'blue' | 'mint' | 'dark';

export type FontId =
  | 'Times New Roman'
  | 'OpenDyslexic'
  | 'Lexend'
  | 'Atkinson Hyperlegible'
  | 'Verdana'
  | 'Arial'
  | 'Comic Sans MS';

export type SimplifyLevel = 1 | 2 | 3;

export type AppView = 'read' | 'metrics' | 'privacy';

export type EngineMode = 'rule-fallback' | 'local-llm';

export type ReadingState = 'idle' | 'reading' | 'finished';

export type QuizQuestionKind = 'comprehension' | 'fill-in-blank';

export interface ReaderSettings {
  theme: ThemeId;
  fontFamily: FontId;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  syllableColors: boolean;
  readingRuler: boolean;
  rulerHeight: number;
  focusMode: boolean;
  qualityMode: boolean;
  selectedLevel: SimplifyLevel;
  lockedLevel: SimplifyLevel | null;
  speechRate: number;
  studentCode: string;
  teacherPin: string;
  backendUrl: string;
  preferLocalBackend: boolean;
}

export interface LibraryText {
  id: string;
  title: string;
  gradeLabel: string;
  subject: string;
  content: string;
  wordCount: number;
  source: 'ornek' | 'ogretmen' | 'kullanici' | 'kamera' | 'gorsel';
  createdAt: string;
}

export interface OcrResult {
  text: string;
  confidence: number;
}

export interface SimplifiedItem {
  original: string;
  simplified: string;
}

export interface GlossaryItem {
  term: string;
  meaning: string;
}

export interface SynonymItem {
  word: string;
  root: string;
  synonyms: string[];
  meaning?: string;
}

export interface SimplificationResult {
  items: SimplifiedItem[];
  glossary: GlossaryItem[];
  synonyms?: SynonymItem[];
  level: SimplifyLevel;
  engine: EngineMode;
  engineLabel: string;
  modelName?: string;
  warnings?: string[];
  createdAt: string;
}

export interface WordDefinition {
  word: string;
  sentence: string;
  meaning: string;
  example: string;
  root?: string;
  synonyms?: string[];
  sourceLabel?: string;
  engine: EngineMode;
}

export interface SummaryResult {
  summary_sentences: string[];
  engine: EngineMode;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer_index: number;
  explanation: string;
}

export interface QuizData {
  questions: QuizQuestion[];
  mode: 'on-test' | 'son-test';
  sourceTextId: string;
  sourceMode: 'orijinal' | 'sade';
  engine: EngineMode;
  questionKind: QuizQuestionKind;
}

export interface ReadingSession {
  oturum_id: string;
  ogrenci_kodu: string;
  tarih: string;
  metin_id: string;
  metin_baslik: string;
  mod: 'orijinal' | 'sade';
  seviye: SimplifyLevel;
  sure_sn: number;
  kelime: number;
  wpm: number;
  quiz_dogru: number;
  quiz_toplam: number;
  memnuniyet: number | null;
  olcum_tamam: 0 | 1;
}

export interface LocalModelInfo {
  connected: boolean;
  engineName: string;
  modelName: string;
  sha256: string;
  backendUrl: string;
  piperAvailable: boolean;
  ramProfile: string;
}

export interface BlockedRequestEntry {
  url: string;
  method: string;
  timestamp: string;
}
