import {
  GlossaryItem,
  LocalModelInfo,
  QuizData,
  SimplifiedItem,
  SimplifyLevel,
  SimplificationResult,
  SummaryResult,
  WordDefinition,
} from './types';
import {
  defineWordWithRuleEngine,
  generateQuizWithRuleEngine,
  getCuratedGlossaryEntry,
  getCuratedSynonyms,
  simplifyWithRuleEngine,
  summarizeWithRuleEngine,
  validateQuizJson,
} from './ruleEngine';
import { extractRichTextVocabulary, lookupTurkishWord } from './turkishDict';

const DEFAULT_MODEL_INFO: LocalModelInfo = {
  connected: false,
  engineName: 'Kural motoru (önizleme)',
  modelName: 'Bağlı yerel model yok (önizleme kural katmanı aktif)',
  sha256: 'Yerel GGUF modeli bağlandığında doğrulanır',
  backendUrl: 'http://127.0.0.1:8765',
  piperAvailable: false,
  ramProfile: 'Standart (8 GB RAM önerisi: Qwen2.5-3B-Instruct Q4_K_M)',
};

export type SseEvent =
  | { type: 'chunk_start'; index: number; total: number }
  | { type: 'items'; items: SimplifiedItem[] }
  | { type: 'glossary'; glossary: GlossaryItem[] }
  | { type: 'done'; warnings?: string[]; model_name?: string }
  | { type: 'error'; message: string };

/**
 * POST fetch üzerinden dönen SSE akışını (data: <tek satır JSON>\n\n) güvenli biçimde ayrıştırır.
 * Yarım kalan TCP/stream parçalarını tamponlar.
 */
export async function parseSseStream(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: SseEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  const onAbort = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('İşlem durduruldu', 'AbortError');
      }
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        for (const line of frame.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload) continue;
          try {
            const parsed = JSON.parse(payload) as SseEvent;
            if (parsed && typeof parsed.type === 'string') {
              onEvent(parsed);
            }
          } catch {
            // Bozuk tekil satırı atla; akış kesilmesin
          }
        }
      }
    }

    // Akış kapanırken tamponda son çerçeve kaldıysa işle
    const tail = (buffer + decoder.decode()).trim();
    if (tail) {
      for (const line of tail.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload) continue;
        try {
          const parsed = JSON.parse(payload) as SseEvent;
          if (parsed && typeof parsed.type === 'string') {
            onEvent(parsed);
          }
        } catch {
          // Yok say
        }
      }
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}

/**
 * Yerel localhost FastAPI sunucusunu 1.8 sn zaman aşımıyla yoklar.
 */
export async function probeLocalBackend(backendUrl: string): Promise<LocalModelInfo> {
  const cleanUrl = backendUrl.replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${cleanUrl}/api/health`, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return { ...DEFAULT_MODEL_INFO, backendUrl: cleanUrl };
    const data = (await res.json()) as {
      engine_name?: string;
      model_name?: string;
      sha256?: string;
      piper_available?: boolean;
      ram_profile?: string;
      llm_ready?: boolean;
    };
    const isLlmReady = Boolean(data.llm_ready);
    const modelName = data.model_name ?? 'Qwen2.5-3B-Instruct (Q4_K_M)';
    return {
      connected: isLlmReady,
      engineName: isLlmReady ? `Yerel LLM bağlı · ${modelName}` : 'Kural motoru (önizleme)',
      modelName,
      sha256: data.sha256 ?? 'Hesaplanmadı',
      backendUrl: cleanUrl,
      piperAvailable: Boolean(data.piper_available),
      ramProfile: data.ram_profile ?? DEFAULT_MODEL_INFO.ramProfile,
    };
  } catch {
    return { ...DEFAULT_MODEL_INFO, backendUrl: cleanUrl };
  }
}

export class LocalLlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalLlmError';
  }
}

export async function simplifyText(params: {
  text: string;
  level: SimplifyLevel;
  qualityMode: boolean;
  backendUrl: string;
  useLocalBackend: boolean;
  onProgress?: (current: number, total: number, partial: SimplifiedItem[]) => void;
  signal?: AbortSignal;
}): Promise<SimplificationResult> {
  const { text, level, qualityMode, backendUrl, useLocalBackend, onProgress, signal } = params;

  if (useLocalBackend) {
    const cleanUrl = backendUrl.replace(/\/$/, '');
    const allItems: SimplifiedItem[] = [];
    const glossaryMap = new Map<string, string>();
    let modelName = 'Yerel GGUF';
    let warnings: string[] = [];
    let currentChunk = 0;
    let totalChunks = 1;
    let streamError: string | null = null;

    const onAbort = () => {
      void fetch(`${cleanUrl}/api/cancel`, { method: 'POST' }).catch(() => undefined);
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await fetch(`${cleanUrl}/api/simplify/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          level,
          quality_mode: qualityMode,
        }),
        signal,
      });

      if (!res.ok || !res.body) {
        let detail = 'Yerel LLM sunucusu şu anda yanıt veremiyor.';
        try {
          const errJson = (await res.json()) as { detail?: string };
          if (errJson.detail) detail = errJson.detail;
        } catch {
          // Varsayılan Türkçe mesajı koru
        }
        throw new LocalLlmError(detail);
      }

      await parseSseStream(
        res.body,
        (event) => {
          if (event.type === 'chunk_start') {
            currentChunk = event.index + 1;
            totalChunks = Math.max(1, event.total);
            onProgress?.(currentChunk, totalChunks, [...allItems]);
          } else if (event.type === 'items' && Array.isArray(event.items)) {
            allItems.push(...event.items);
            onProgress?.(currentChunk, totalChunks, [...allItems]);
          } else if (event.type === 'glossary' && Array.isArray(event.glossary)) {
            for (const g of event.glossary) {
              glossaryMap.set(g.term, g.meaning);
            }
          } else if (event.type === 'done') {
            if (event.model_name) modelName = event.model_name;
            if (Array.isArray(event.warnings)) warnings = event.warnings;
          } else if (event.type === 'error') {
            streamError = event.message || 'Yerel LLM akışı sırasında bir hata oluştu.';
          }
        },
        signal
      );

      if (streamError) {
        throw new LocalLlmError(streamError);
      }

      return {
        items: allItems,
        glossary: [...glossaryMap.entries()].map(([term, meaning]) => ({ term, meaning })),
        level,
        engine: 'local-llm',
        engineLabel: `Yerel LLM bağlı · ${modelName}`,
        modelName,
        warnings,
        createdAt: new Date().toISOString(),
      };
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      if (err instanceof LocalLlmError) throw err;
      // Sessiz fallback YOK: dürüst hata fırlat, kullanıcı "Kural motoruyla dene" seçebilsin.
      throw new LocalLlmError(
        'Yerel LLM bağlantısı kesildi. İstersen bu metni kural motoru (önizleme) ile deneyebilirsin.'
      );
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  const ruleResult = await simplifyWithRuleEngine(text, level, qualityMode, onProgress, signal);
  const enriched = await extractRichTextVocabulary(text, ruleResult.glossary, getCuratedSynonyms);
  return {
    ...ruleResult,
    glossary: enriched.glossary,
    synonyms: enriched.synonyms,
  };
}

export async function summarizeText(params: {
  text: string;
  backendUrl: string;
  useLocalBackend: boolean;
}): Promise<SummaryResult> {
  if (params.useLocalBackend) {
    try {
      const res = await fetch(`${params.backendUrl.replace(/\/$/, '')}/api/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: params.text }),
      });
      if (res.ok) {
        const data = (await res.json()) as { summary_sentences?: string[] };
        if (Array.isArray(data.summary_sentences) && data.summary_sentences.length > 0) {
          return {
            summary_sentences: data.summary_sentences,
            engine: 'local-llm',
          };
        }
      }
    } catch {
      // Kural motoruna düş
    }
  }
  return summarizeWithRuleEngine(params.text);
}

export async function defineWord(params: {
  word: string;
  sentence: string;
  backendUrl: string;
  useLocalBackend: boolean;
}): Promise<WordDefinition> {
  if (params.useLocalBackend) {
    try {
      const res = await fetch(`${params.backendUrl.replace(/\/$/, '')}/api/define`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: params.word, sentence: params.sentence }),
      });
      if (res.ok) {
        const data = (await res.json()) as { meaning?: string; example?: string };
        if (data.meaning) {
          return {
            word: params.word,
            sentence: params.sentence,
            meaning: data.meaning,
            example: data.example ?? '',
            engine: 'local-llm',
          };
        }
      }
    } catch {
      // Kural motoruna düş
    }
  }
  const cleanWord = params.word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const shortSentence = params.sentence.trim().slice(0, 160);

  // 1) Yerel çevrimdışı Türkçe sözlükte (61.000+ madde + ek soyma/kök bulma) ara
  const dictHit = await lookupTurkishWord(params.word, getCuratedSynonyms);

  // 2) Örnek/eğitim kavramları için öğrenci dostu tanım önceliklidir (eş anlamlılar sözlükle zenginleştirilir)
  const curated = getCuratedGlossaryEntry(params.word);
  if (curated) {
    const mergedSyns = [...new Set([...getCuratedSynonyms(curated.key), ...(dictHit?.synonyms ?? [])])].slice(0, 5);
    return {
      word: cleanWord || params.word,
      sentence: params.sentence,
      meaning: curated.meaning,
      example: curated.example,
      synonyms: mergedSyns.length > 0 ? mergedSyns : undefined,
      sourceLabel: 'Temel Kavram Sözlüğü',
      engine: 'rule-fallback',
    };
  }

  // 3) Kapsamlı çevrimdışı Türkçe sözlük sonucu
  if (dictHit) {
    const isStemMatch = dictHit.matchedBy === 'stem' && dictHit.root && dictHit.root !== cleanWord.toLocaleLowerCase('tr-TR');
    return {
      word: cleanWord || params.word,
      sentence: params.sentence,
      meaning: dictHit.meaning,
      example: shortSentence ? `Metindeki kullanım: ${shortSentence}` : '',
      root: isStemMatch ? dictHit.root : undefined,
      synonyms: dictHit.synonyms.length > 0 ? dictHit.synonyms : undefined,
      sourceLabel: 'Çevrimdışı Türkçe Sözlük',
      engine: 'rule-fallback',
    };
  }

  return defineWordWithRuleEngine(params.word, params.sentence);
}

export async function generateQuiz(params: {
  text: string;
  textId: string;
  mode: 'on-test' | 'son-test';
  sourceMode: 'orijinal' | 'sade';
  backendUrl: string;
  useLocalBackend: boolean;
}): Promise<QuizData> {
  if (params.useLocalBackend) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${params.backendUrl.replace(/\/$/, '')}/api/quiz`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: params.text,
            retry: attempt === 1,
          }),
        });
        if (res.ok) {
          const raw = await res.json();
          const validated = validateQuizJson(raw);
          if (validated) {
            return {
              questions: validated,
              mode: params.mode,
              sourceTextId: params.textId,
              sourceMode: params.sourceMode,
              engine: 'local-llm',
              questionKind: 'comprehension',
            };
          }
        }
      } catch {
        break;
      }
    }
  }

  const ruleQuiz = generateQuizWithRuleEngine(params.text, params.textId);
  return {
    questions: ruleQuiz.questions,
    mode: params.mode,
    sourceTextId: params.textId,
    sourceMode: params.sourceMode,
    engine: 'rule-fallback',
    questionKind: ruleQuiz.questionKind,
  };
}
