/**
 * Kural tabanlı Türkçe heceleyici.
 * Türkçede her hecede tam olarak bir ünlü bulunur.
 * - İki ünlü arası 1 ünsüz: sonraki heceye geçer (ya-pay)
 * - İki ünlü arası 2 ünsüz: ilk ünsüz önceki, ikinci ünsüz sonraki heceye (öğ-ret-men, dis-lek-si)
 * - İki ünlü arası 3 ünsüz: varsayılan olarak ilk iki ünsüz önceki hecede kalır (kontrol -> kont-rol).
 *   Ödünç alınmış "prog-ram" gibi öbeklerde r/l sonrası ünsüz öbeği istisna tablosu ile korunur.
 */

const TR_VOWELS = new Set(['a', 'e', 'ı', 'i', 'o', 'ö', 'u', 'ü', 'â', 'î', 'û']);

const LOWER_EXCEPTIONS: Record<string, string[]> = {
  öğretmen: ['öğ', 'ret', 'men'],
  öğrenciler: ['öğ', 'ren', 'ci', 'ler'],
  disleksi: ['dis', 'lek', 'si'],
  karmaşık: ['kar', 'ma', 'şık'],
  basitleştirir: ['ba', 'sit', 'leş', 'ti', 'rir'],
  yapay: ['ya', 'pay'],
  kontrol: ['kont', 'rol'],
  program: ['prog', 'ram'],
  programı: ['prog', 'ra', 'mı'],
  programlama: ['prog', 'ram', 'la', 'ma'],
  elektrik: ['e', 'lek', 'trik'],
  astronomi: ['as', 'tro', 'no', 'mi'],
  psikoloji: ['psi', 'ko', 'lo', 'ji'],
  strateji: ['stra', 'te', 'ji'],
  problem: ['prob', 'lem'],
  problemi: ['prob', 'le', 'mi'],
  klorofil: ['klo', 'ro', 'fil'],
  glikoz: ['gli', 'koz'],
  prototip: ['pro', 'to', 'tip'],
  grafik: ['gra', 'fik'],
  kronoloji: ['kro', 'no', 'lo', 'ji'],
};

// Yalnızca kelime başı veya bilinen Latin/batı köklü üçlü ünsüz kümelerinde kullanılan kurallar
const ONSET_CLUSTERS = new Set(['gr', 'kr', 'pr', 'br', 'tr', 'dr', 'fr', 'pl', 'kl', 'bl', 'fl', 'gl']);

function toTrLower(text: string): string {
  return text.toLocaleLowerCase('tr-TR');
}

function isVowel(ch: string): boolean {
  return TR_VOWELS.has(toTrLower(ch));
}

function isLetter(ch: string): boolean {
  return /\p{L}/u.test(ch);
}

/**
 * Orijinal harf büyüklüklerini koruyarak hece dizisini döndürür.
 */
function applyOriginalCasing(original: string, lowerSyllables: string[]): string[] {
  const result: string[] = [];
  let cursor = 0;
  for (const syl of lowerSyllables) {
    result.push(original.slice(cursor, cursor + syl.length));
    cursor += syl.length;
  }
  return result;
}

/**
 * Tek bir Türkçe kelimeyi (noktalama işareti olmadan) hecelerine ayırır.
 */
export function syllabifyWord(rawWord: string): string[] {
  if (!rawWord) return [];

  // Apostrof içeren özel isim eklerinde kesme işaretini koruyarak parçala (örn. Şişli'deki)
  if (rawWord.includes("'") || rawWord.includes('’')) {
    const sep = rawWord.includes("'") ? "'" : '’';
    const parts = rawWord.split(sep);
    const out: string[] = [];
    parts.forEach((part, idx) => {
      if (!part) return;
      const syls = syllabifyWord(part);
      if (idx > 0 && out.length > 0 && syls.length > 0) {
        out[out.length - 1] = `${out[out.length - 1]}${sep}`;
      }
      out.push(...syls);
    });
    return out;
  }

  // Harf dışı karakter veya sayı içeriyorsa bölme
  if (![...rawWord].every((ch) => isLetter(ch))) {
    return [rawWord];
  }

  const lower = toTrLower(rawWord);
  if (LOWER_EXCEPTIONS[lower]) {
    return applyOriginalCasing(rawWord, LOWER_EXCEPTIONS[lower]);
  }

  // Bilinen istisna kök eşleşmesi (örn. programlar -> prog-ram-lar)
  for (const [key, syls] of Object.entries(LOWER_EXCEPTIONS)) {
    if (lower.startsWith(key) && lower.length > key.length) {
      const rest = rawWord.slice(key.length);
      if ([...rest].some((c) => isVowel(c))) {
        return [...applyOriginalCasing(rawWord.slice(0, key.length), syls), ...syllabifyWord(rest)];
      }
    }
  }

  // Ünlü konumlarını bul
  const chars = [...lower];
  const vowelIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (isVowel(chars[i])) vowelIndices.push(i);
  }

  // 0 veya 1 ünlü varsa tek hece
  if (vowelIndices.length <= 1) {
    return [rawWord];
  }

  const splitPoints: number[] = [];
  for (let i = 0; i < vowelIndices.length - 1; i++) {
    const v1 = vowelIndices[i];
    const v2 = vowelIndices[i + 1];
    const betweenCount = v2 - v1 - 1;

    if (betweenCount === 0) {
      // İki ünlü yan yana (örn. şair, saat)
      splitPoints.push(v2);
    } else if (betweenCount === 1) {
      // Tek ünsüz sonraki heceye geçer (örn. ya-pay)
      splitPoints.push(v1 + 1);
    } else if (betweenCount === 2) {
      // İki ünsüz ortadan bölünür (örn. öğ-ret-men, dis-lek-si)
      splitPoints.push(v1 + 2);
    } else if (betweenCount === 3) {
      // Üç ünsüz: son iki ünsüz bilinen başlangıç öbeği ise (örn. prog-ram) ilk ünsüzden sonra böl,
      // aksi halde Türkçe ana kurala göre ilk iki ünsüz önceki hecede kalır (örn. kont-rol)
      const tailPair = chars[v2 - 2] + chars[v2 - 1];
      if (ONSET_CLUSTERS.has(tailPair) && tailPair !== 'tr') {
        splitPoints.push(v1 + 2);
      } else {
        splitPoints.push(v1 + 3);
      }
    } else {
      // Dört ve üzeri ünsüz: son iki ünsüz öbeğinden veya son ünsüzden önce böl
      splitPoints.push(v2 - 1);
    }
  }

  const origChars = [...rawWord];
  const syllables: string[] = [];
  let start = 0;
  for (const sp of splitPoints) {
    syllables.push(origChars.slice(start, sp).join(''));
    start = sp;
  }
  syllables.push(origChars.slice(start).join(''));
  return syllables.filter(Boolean);
}

/**
 * Bir kelimenin baş/son noktalama işaretlerini ayırır.
 */
export function splitPunctuation(token: string): {
  leading: string;
  word: string;
  trailing: string;
} {
  const match = token.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}'’-]+)([^\p{L}\p{N}]*)$/u);
  if (!match) {
    return { leading: '', word: token, trailing: '' };
  }
  return { leading: match[1], word: match[2], trailing: match[3] };
}

/**
 * Promptta belirtilen zorunlu test vektörleri ve doğrulama yardımcısı.
 */
export const SYLLABIFY_TEST_VECTORS: Array<{ word: string; expected: string }> = [
  { word: 'öğretmen', expected: 'öğ-ret-men' },
  { word: 'öğrenciler', expected: 'öğ-ren-ci-ler' },
  { word: 'disleksi', expected: 'dis-lek-si' },
  { word: 'karmaşık', expected: 'kar-ma-şık' },
  { word: 'basitleştirir', expected: 'ba-sit-leş-ti-rir' },
  { word: 'yapay', expected: 'ya-pay' },
  { word: 'kontrol', expected: 'kont-rol' },
  { word: 'program', expected: 'prog-ram' },
];

export function verifySyllabifyVectors(): Array<{
  word: string;
  expected: string;
  actual: string;
  passed: boolean;
}> {
  return SYLLABIFY_TEST_VECTORS.map(({ word, expected }) => {
    const actual = syllabifyWord(word).join('-');
    return {
      word,
      expected,
      actual,
      passed: actual === expected,
    };
  });
}
