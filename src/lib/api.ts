import {
  LocalModelInfo,
  QuizData,
  SimplifyLevel,
  SimplificationResult,
  SummaryResult,
  WordDefinition,
} from './types';
import {
  defineWordWithRuleEngine,
  generateQuizWithRuleEngine,
  simplifyWithRuleEngine,
  summarizeWithRuleEngine,
  validateQuizJson,
} from './ruleEngine';
import { chunkTextBySentences } from './textUtils';

const DEFAULT_MODEL_INFO: LocalModelInfo = {
  connected: false,
  engineName: 'Kural motoru (önizleme)',
  modelName: 'Bağlı yerel model yok (önizleme kural katmanı aktif)',
  sha256: 'Yerel GGUF modeli bağlandığında doğrulanır',
  backendUrl: 'http://127.0.0.1:8765',
  piperAvailable: false,
  ramProfile: 'Standart (8 GB RAM önerisi: Qwen2.5-3B-Instruct Q4_K_M)',
};

/**
 * Yalnızca kullanıcının açıkça etkinleştirdiği yerel localhost FastAPI sunucusunu yoklar.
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
    return {
      connected: isLlmReady,
      engineName: isLlmReady ? 'Yerel LLM bağlı' : 'Kural motoru (önizleme)',
      modelName: data.model_name ?? 'Qwen2.5-3B-Instruct (Q4_K_M)',
      sha256: data.sha256 ?? 'Hesaplanmadı',
      backendUrl: cleanUrl,
      piperAvailable: Boolean(data.piper_available),
      ramProfile: data.ram_profile ?? DEFAULT_MODEL_INFO.ramProfile,
    };
  } catch {
    return { ...DEFAULT_MODEL_INFO, backendUrl: cleanUrl };
  }
}

export async function simplifyText(params: {
  text: string;
  level: SimplifyLevel;
  qualityMode: boolean;
  backendUrl: string;
  useLocalBackend: boolean;
  onProgress?: (current: number, total: number, partial: SimplificationResult['items']) => void;
  signal?: AbortSignal;
}): Promise<SimplificationResult> {
  const { text, level, qualityMode, backendUrl, useLocalBackend, onProgress, signal } = params;

  if (useLocalBackend) {
    const cleanUrl = backendUrl.replace(/\/$/, '');
    try {
      const chunks = chunkTextBySentences(text, 400, 600);
      const allItems: SimplificationResult['items'] = [];
      const glossaryMap = new Map<string, string>();
      let modelName = 'Yerel GGUF';

      for (let i = 0; i < chunks.length; i++) {
        if (signal?.aborted) throw new DOMException('İşlem durduruldu', 'AbortError');
        const res = await fetch(`${cleanUrl}/api/simplify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: chunks[i],
            level,
            quality_mode: qualityMode,
          }),
          signal,
        });
        if (!res.ok) throw new Error('Yerel LLM yanıt veremedi.');
        const data = (await res.json()) as {
          items?: SimplificationResult['items'];
          glossary?: SimplificationResult['glossary'];
          model_name?: string;
        };
        if (data.model_name) modelName = data.model_name;
        if (Array.isArray(data.items)) {
          allItems.push(...data.items);
          onProgress?.(i + 1, chunks.length, [...allItems]);
        }
        if (Array.isArray(data.glossary)) {
          for (const g of data.glossary) {
            glossaryMap.set(g.term, g.meaning);
          }
        }
      }

      return {
        items: allItems,
        glossary: [...glossaryMap.entries()].map(([term, meaning]) => ({ term, meaning })),
        level,
        engine: 'local-llm',
        engineLabel: 'Yerel LLM bağlı',
        modelName,
        createdAt: new Date().toISOString(),
      };
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      // Bağlantı kurulamazsa dürüst biçimde önizleme kural motoruna düş
    }
  }

  return simplifyWithRuleEngine(text, level, qualityMode, onProgress, signal);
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
    // JSON şeması bozuksa 1 kez yeniden deneme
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
            };
          }
        }
      } catch {
        break;
      }
    }
  }

  return {
    questions: generateQuizWithRuleEngine(params.text, params.textId),
    mode: params.mode,
    sourceTextId: params.textId,
    sourceMode: params.sourceMode,
    engine: 'rule-fallback',
  };
}
