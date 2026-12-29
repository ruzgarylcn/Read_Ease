/**
 * Metin bölme, kelime sayma ve parçalama yardımcıları.
 */

const ABBREVIATIONS = new Set([
  'dr.',
  'prof.',
  'doç.',
  'yy.',
  'vb.',
  'vs.',
  'örn.',
  'st.',
  'sn.',
  'bkz.',
  'm.ö.',
  'm.s.',
]);

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Türkçe metni kısaltmalara dikkat ederek cümlelere ayırır.
 */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const tokens = normalized.split(' ');
  const sentences: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    current.push(token);

    const endsSentence = /[.!?…]["”’)]?$/.test(token);
    const lowerToken = token.toLocaleLowerCase('tr-TR').replace(/["”’)]$/, '');
    const isNumberDot = /^\d+\.$/.test(lowerToken);
    const isAbbrev = ABBREVIATIONS.has(lowerToken);

    if (endsSentence && !isAbbrev && !isNumberDot) {
      const sentence = current.join(' ').trim();
      if (sentence) sentences.push(sentence);
      current = [];
    }
  }

  if (current.length > 0) {
    const rest = current.join(' ').trim();
    if (rest) sentences.push(rest);
  }

  return sentences;
}

/**
 * Uzun metinleri cümle sınırından 400-600 kelimelik parçalara böler.
 */
export function chunkTextBySentences(text: string, minWords = 400, maxWords = 600): string[] {
  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) return [];

  const chunks: string[] = [];
  let bucket: string[] = [];
  let bucketWords = 0;

  for (const sentence of sentences) {
    const wCount = countWords(sentence);
    if (bucketWords > 0 && bucketWords + wCount > maxWords) {
      chunks.push(bucket.join(' '));
      bucket = [sentence];
      bucketWords = wCount;
    } else {
      bucket.push(sentence);
      bucketWords += wCount;
      if (bucketWords >= minWords && bucketWords <= maxWords) {
        chunks.push(bucket.join(' '));
        bucket = [];
        bucketWords = 0;
      }
    }
  }

  if (bucket.length > 0) {
    chunks.push(bucket.join(' '));
  }

  return chunks;
}

export function normalizeTurkishWord(word: string): string {
  return word
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .split(/['’]/)[0]
    .toLocaleLowerCase('tr-TR');
}
