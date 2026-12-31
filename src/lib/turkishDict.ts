import { GlossaryItem, SynonymItem } from './types';

/**
 * %100 çevrimdışı, aynı kaynaktan (/dict/tr-dict.json) tembel yüklenen Türkçe sözlük
 * ve Türkçe ek ayıklayıcı (kök bulucu) modülü.
 * Çalışma anında hiçbir dış ağ isteği yapmaz.
 */

export interface DictLookupResult {
  term: string;
  meaning: string;
  matchedBy: 'exact' | 'stem';
  root?: string;
  synonyms: string[];
}

const BACK_VOWELS = new Set(['a', 'ı', 'o', 'u', 'â', 'û']);
const FRONT_VOWELS = new Set(['e', 'i', 'ö', 'ü', 'î']);

// Çoktan aza (en uzun önce) sıralı yaygın Türkçe çekim/yapım ekleri
const NOMINAL_SUFFIXES: readonly string[] = [
  'larından', 'lerinden', 'larımızda', 'lerimizde', 'larımızdan', 'lerimizden',
  'larımıza', 'lerimize', 'larımızı', 'lerimizi', 'larımız', 'lerimiz',
  'larınız', 'leriniz', 'larına', 'lerine', 'larını', 'lerini', 'larında', 'lerinde',
  'larım', 'lerim', 'ların', 'lerin', 'ları', 'leri', 'larla', 'lerle',
  'sından', 'sinden', 'sundan', 'sünden', 'sında', 'sinde', 'sunda', 'sünde',
  'sının', 'sinin', 'sunun', 'sünün', 'sına', 'sine', 'suna', 'süne',
  'ından', 'inden', 'undan', 'ünden', 'ında', 'inde', 'unda', 'ünde',
  'ımız', 'imiz', 'umuz', 'ümüz', 'ınız', 'iniz', 'unuz', 'ünüz',
  'daki', 'deki', 'taki', 'teki', 'ndaki', 'ndeki',
  'ndan', 'nden',
  'dan', 'den', 'tan', 'ten',
  'dır', 'dir', 'dur', 'dür', 'tır', 'tir', 'tur', 'tür',
  'nın', 'nin', 'nun', 'nün',
  'yla', 'yle',
  'lar', 'ler',
  'nda', 'nde',
  'ile',
  'sı', 'si', 'su', 'sü',
  'ım', 'im', 'um', 'üm',
  'ın', 'in', 'un', 'ün',
  'na', 'ne', 'nı', 'ni', 'nu', 'nü',
  'ya', 'ye', 'yı', 'yi', 'yu', 'yü',
  'da', 'de', 'ta', 'te',
  'la', 'le',
  'ca', 'ce', 'ça', 'çe',
  'ki',
  'ı', 'i', 'u', 'ü', 'a', 'e', 'm', 'n', 's',
];

const DERIVATIONAL_SUFFIXES: readonly string[] = [
  'sızlık', 'sizlik', 'suzluk', 'süzlük',
  'cılık', 'cilik', 'culuk', 'cülük',
  'çılık', 'çilik', 'çuluk', 'çülük',
  'lılık', 'lilik', 'luluk', 'lülük',
  'lık', 'lik', 'luk', 'lük',
  'lığı', 'liği', 'luğu', 'lüğü',
  'sız', 'siz', 'suz', 'süz',
  'lı', 'li', 'lu', 'lü',
  'cı', 'ci', 'cu', 'cü',
  'çı', 'çi', 'çu', 'çü',
  'sal', 'sel',
  'daş', 'deş', 'taş', 'teş',
];

const VERBAL_SUFFIXES: readonly string[] = [
  'maktadırlar', 'mektedirler', 'maktadır', 'mektedir',
  'maktaydı', 'mekteydi', 'maktayım', 'mekteyim', 'maktayız', 'mekteyiz',
  'ıyordular', 'iyordular', 'uyordular', 'üyordular',
  'ıyordum', 'iyordum', 'uyordum', 'üyordum',
  'ıyorduk', 'iyorduk', 'uyorduk', 'üyorduk',
  'ıyordu', 'iyordu', 'uyordu', 'üyordu',
  'ıyorlar', 'iyorlar', 'uyorlar', 'üyorlar',
  'ıyorum', 'iyorum', 'uyorum', 'üyorum',
  'ıyoruz', 'iyoruz', 'uyoruz', 'üyoruz',
  'ıyorsun', 'iyorsun', 'uyorsun', 'üyorsun',
  'ıyor', 'iyor', 'uyor', 'üyor',
  'yorduk', 'yordum', 'yordu', 'yorlar', 'yorum', 'yoruz', 'yorsun', 'yor',
  'acaktır', 'ecektir', 'acaklar', 'ecekler',
  'acağım', 'eceğim', 'acağız', 'eceğiz',
  'acaksın', 'eceksin', 'acaktı', 'ecekti',
  'acak', 'ecek', 'acağı', 'eceği',
  'yacak', 'yecek', 'yacağı', 'yeceği',
  'mıştır', 'miştir', 'muştur', 'müştür',
  'mışlar', 'mişler', 'muşlar', 'müşler',
  'mıştı', 'mişti', 'muştu', 'müştü',
  'mışım', 'mişim', 'muşum', 'müşüm',
  'mışız', 'mişiz', 'muşuz', 'müşüz',
  'mış', 'miş', 'muş', 'müş',
  'dılar', 'diler', 'dular', 'düler',
  'tılar', 'tiler', 'tular', 'tüler',
  'dınız', 'diniz', 'dunuz', 'dünüz',
  'tınız', 'tiniz', 'tunuz', 'tünüz',
  'dık', 'dik', 'duk', 'dük',
  'tık', 'tik', 'tuk', 'tük',
  'dım', 'dim', 'dum', 'düm',
  'tım', 'tim', 'tum', 'tüm',
  'dın', 'din', 'dun', 'dün',
  'tın', 'tin', 'tun', 'tün',
  'dı', 'di', 'du', 'dü',
  'tı', 'ti', 'tu', 'tü',
  'dığı', 'diği', 'duğu', 'düğü',
  'tığı', 'tiği', 'tuğu', 'tüğü',
  'dığın', 'diğin', 'duğun', 'düğün',
  'tığın', 'tiğin', 'tuğun', 'tüğün',
  'dıkları', 'dikleri', 'dukları', 'dükleri',
  'tıkları', 'tikleri', 'tukları', 'tükleri',
  'arak', 'erek', 'yarak', 'yerek',
  'ınca', 'ince', 'unca', 'ünce', 'yınca', 'yince',
  'madan', 'meden', 'maksızın', 'meksizin',
  'ması', 'mesi', 'manın', 'menin', 'maya', 'meye', 'mayı', 'meyi',
  'ma', 'me', 'mak', 'mek',
  'abilir', 'ebilir', 'abilirdi', 'ebilirdi', 'amaz', 'emez',
  'maz', 'mez', 'malı', 'meli',
  'alım', 'elim', 'sın', 'sin', 'sun', 'sün',
  'ır', 'ir', 'ur', 'ür', 'ar', 'er', 'r',
  'an', 'en', 'yan', 'yen',
  'ıp', 'ip', 'up', 'üp', 'yıp', 'yip', 'yup', 'yüp',
];

const VOICE_SUFFIXES: readonly string[] = [
  'tırıl', 'tiril', 'turul', 'türül',
  'dırıl', 'diril', 'durul', 'dürül',
  'tır', 'tir', 'tur', 'tür',
  'dır', 'dir', 'dur', 'dür',
  'ıl', 'il', 'ul', 'ül',
  'ın', 'in', 'un', 'ün',
  'ış', 'iş', 'uş', 'üş',
  'l', 'n', 't',
];

// Metin sözlüğü ve eş anlamlı taramasında atlanacak çok sık işlev kelimeleri
const STOPWORDS = new Set([
  've', 'ile', 'için', 'ama', 'fakat', 'ancak', 'lakin', 'oysa', 'çünkü', 'zira',
  'gibi', 'kadar', 'daha', 'çok', 'bir', 'bu', 'şu', 'o', 'hem', 'ya', 'ne',
  'mi', 'mı', 'mu', 'mü', 'olarak', 'olan', 'oldu', 'olur', 'olsa', 'olup',
  'olduğu', 'olduğunu', 'olanlar', 'olmak', 'olabilir', 'olanı', 'olması',
  'içinde', 'sonra', 'önce', 'zaman', 'göre', 'üzere', 'karşı', 'rağmen',
  'dolayı', 'dahi', 'bile', 'sadece', 'yalnızca', 'zaten', 'böyle', 'şöyle',
  'öyle', 'nasıl', 'neden', 'niçin', 'hangi', 'kimin', 'kime', 'kimi', 'kimse',
  'bunun', 'şunun', 'onun', 'bunlar', 'şunlar', 'onlar', 'buna', 'bunu', 'bundan',
  'bunda', 'bizi', 'bize', 'bizim', 'sizi', 'size', 'sizin', 'kendi', 'kendisi',
  'kendine', 'bütün', 'tüm', 'her', 'bazı', 'birkaç', 'aynı', 'başka', 'hiç',
  'hiçbir', 'yok', 'yoktur', 'var', 'vardı', 'vardır', 'değil', 'değildir',
  'arasında', 'arasındaki', 'dışında', 'dışındaki', 'üzerine', 'üzerinde', 'üzerindeki',
  'altında', 'altındaki', 'yanında', 'yanındaki', 'hakkında', 'hakkındaki',
  'içindeki', 'sonraki', 'önceki', 'karşısındaki', 'etrafindaki', 'etrafındaki',
  'yine', 'tekrar', 'artık', 'henüz', 'şimdi', 'burada', 'orada', 'şurada',
  'böylece', 'ayrıca', 'üstelik', 'yani', 'hatta', 'eger', 'eğer', 'ise',
  'tarafından', 'birlikte', 'sırasında', 'halde', 'hâlde', 'şekilde', 'biçimde',
  'yapılan', 'edilen', 'verilen', 'alınan', 'bulunan', 'gelen', 'giden', 'etmek',
  'yapmak', 'demek', 'gerek', 'diye', 'biri', 'birini', 'birine', 'birçok',
  'şey', 'şeyler', 'şeyi', 'şeyin', 'kadar', 'tane', 'adet', 'önceki', 'sonraki',
]);

// TDK tanım metinlerinden eş anlamlı ayıklarken elenecek genel isim/kalıp kelimeleri
const NOT_SYNONYM_WORDS = new Set([
  'kimse', 'yer', 'şey', 'durum', 'durumu', 'işi', 'biçim', 'biçimi', 'tür', 'türü',
  'çeşit', 'olan', 'eden', 'alan', 'veren', 'yapan', 'gibi', 'veya', 'ya', 'vb',
  'vb.', 'karşıtı', 'olarak', 'bir', 'iki', 'üç', 'her', 'çok', 'az', 'göre',
  'bkz', 'eski', 'yeni', 'büyük', 'küçük', 'ilk', 'son', 'için', 'ile', 'kadar',
  'madde', 'araç', 'aleti', 'bölümü', 'parçası', 'bütünü', 'tarafı', 'yönü',
  'miktar', 'alanı', 'yapısı', 'hâli', 'hali', 'işlev', 'süre', 'süreci', 'kişi',
]);

export function foldCircumflex(str: string): string {
  return str
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .replace(/Â/g, 'a')
    .replace(/Î/g, 'i')
    .replace(/Û/g, 'u');
}

export function normalizeDictKey(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .split(/['’]/)[0]
    .toLocaleLowerCase('tr-TR')
    .trim();
}

function lastVowelOf(stem: string): string | null {
  for (let i = stem.length - 1; i >= 0; i--) {
    const ch = stem[i];
    if (BACK_VOWELS.has(ch) || FRONT_VOWELS.has(ch)) return ch;
  }
  return null;
}

function infinitiveSuffixFor(stem: string): 'mak' | 'mek' {
  const v = lastVowelOf(stem);
  return v && FRONT_VOWELS.has(v) ? 'mek' : 'mak';
}

function pushSoftenedVariants(target: Set<string>, stem: string): void {
  if (stem.length < 2) return;
  const last = stem[stem.length - 1];
  const base = stem.slice(0, -1);
  if (last === 'b') target.add(base + 'p');
  else if (last === 'c') target.add(base + 'ç');
  else if (last === 'd') target.add(base + 't');
  else if (last === 'ğ') {
    target.add(base + 'k');
    target.add(base + 'g');
  }
}

function pushVowelNarrowingVariants(target: Set<string>, stem: string): void {
  if (stem.length < 2) return;
  const last = stem[stem.length - 1];
  const base = stem.slice(0, -1);
  // anlıyor → anla, bekliyor → bekle, istiyor → iste, söylüyor → söyle, yiyor → ye, diyor → de
  if (last === 'ı') {
    target.add(base + 'a');
    target.add(base + 'amak');
  } else if (last === 'i') {
    target.add(base + 'e');
    target.add(base + 'emek');
  } else if (last === 'u') {
    target.add(base + 'o');
    target.add(base + 'a');
    target.add(base + 'amak');
  } else if (last === 'ü') {
    target.add(base + 'ö');
    target.add(base + 'e');
    target.add(base + 'emek');
  }
}

function pushVowelInsertionVariants(target: Set<string>, stem: string): void {
  // şehir → şehri, akıl → aklı, burun → burnu, ağız → ağzı, fikir → fikri, vakit → vakti
  const vowels = 'aeıioöuü';
  if (stem.length >= 4 && stem.length <= 7) {
    const cLast = stem[stem.length - 1];
    const cPrev = stem[stem.length - 2];
    if (!vowels.includes(cLast) && !vowels.includes(cPrev)) {
      const prefix = stem.slice(0, -1);
      for (const ins of ['i', 'ı', 'u', 'ü']) {
        target.add(prefix + ins + cLast);
      }
    }
  }
}

/**
 * Verilen Türkçe kelimenin olası kök ve mastar adaylarını öncelik sırasıyla üretir.
 * Hem tarayıcıda hem Node.js testlerinde saf fonksiyon olarak çalışır.
 */
export function getTurkishStemCandidates(rawWord: string): string[] {
  const base = normalizeDictKey(rawWord);
  if (!base) return [];

  const ordered = new Set<string>();
  const add = (w: string) => {
    const clean = w.trim();
    if (clean.length >= 2) ordered.add(clean);
  };

  add(base);
  const folded = foldCircumflex(base);
  if (folded !== base) add(folded);

  const frontier = new Set<string>([base]);
  const visited = new Set<string>([base]);

  const enqueue = (cand: string, nextSet: Set<string>) => {
    if (cand.length < 2) return;
    add(cand);
    const f = foldCircumflex(cand);
    if (f !== cand) add(f);
    if (!visited.has(cand)) {
      visited.add(cand);
      nextSet.add(cand);
    }
  };

  // En fazla 3 geçişli ek soyma (ör. kitap-lar-ım-dan, güzel-liğ-i, gerçekleştir-il-di)
  for (let pass = 0; pass < 3; pass++) {
    const next = new Set<string>();
    for (const cur of frontier) {
      if (cur.length < 3) continue;

      // 1) İsim çekim ekleri (isim köküne asla -mak/-mek eklenmez)
      for (const suf of NOMINAL_SUFFIXES) {
        if (cur.endsWith(suf) && cur.length - suf.length >= 2) {
          const stem = cur.slice(0, -suf.length);
          enqueue(stem, next);
          pushSoftenedVariants(ordered, stem);
          pushVowelInsertionVariants(ordered, stem);
        }
      }

      // 2) Yapım ekleri
      for (const suf of DERIVATIONAL_SUFFIXES) {
        if (cur.endsWith(suf) && cur.length - suf.length >= 2) {
          const stem = cur.slice(0, -suf.length);
          enqueue(stem, next);
          pushSoftenedVariants(ordered, stem);
        }
      }

      // 3) Fiil çekim ekleri (+ mastar ve daralma dönüşümü)
      for (const suf of VERBAL_SUFFIXES) {
        if (cur.endsWith(suf) && cur.length - suf.length >= 2) {
          // Çoğul eki -lar/-ler içeren isimlerde -r soyarak sahte "-lamak/-lemek" fiili üretme (ağaçlar ≠ ağaçlamak)
          if (
            (suf === 'r' || suf === 'ar' || suf === 'er') &&
            (cur.endsWith('lar') || cur.endsWith('ler'))
          ) {
            continue;
          }
          const stem = cur.slice(0, -suf.length);
          enqueue(stem, next);
          const inf = stem + infinitiveSuffixFor(stem);
          add(inf);
          pushSoftenedVariants(ordered, stem);
          // edil/et, gid/git gibi yumuşak fiil kökleri
          if (stem.endsWith('d')) {
            const tStem = stem.slice(0, -1) + 't';
            add(tStem + infinitiveSuffixFor(tStem));
          }
          // -iyor / -ıyor daralma tersine çevrimi (anlıyor → anlamak, bekliyor → beklemek)
          if (suf.includes('yor')) {
            pushVowelNarrowingVariants(ordered, stem);
            // Ünlü düştükten sonra kalan kök: anl + ıyor → anla-mak
            add(stem + 'a');
            add(stem + 'e');
            add(stem + 'amak');
            add(stem + 'emek');
          }
          // -y ile bağlanan ekler (okuyarak → oku, başlıyor → başla)
          if (stem.endsWith('y') && stem.length >= 3) {
            const noY = stem.slice(0, -1);
            enqueue(noY, next);
            add(noY + infinitiveSuffixFor(noY));
          }
        }
      }

      // 4) Fiil çatı ekleri (-il, -ın, -dır, -tır)
      for (const suf of VOICE_SUFFIXES) {
        if (cur.endsWith(suf) && cur.length - suf.length >= 2) {
          const stem = cur.slice(0, -suf.length);
          const inf = stem + infinitiveSuffixFor(stem);
          add(inf);
          if (pass < 2 && stem.length >= 3) {
            enqueue(stem, next);
          }
        }
      }

      // Yumuşama dönüşünü her seviyede dene
      pushSoftenedVariants(ordered, cur);
      pushVowelInsertionVariants(ordered, cur);
    }

    frontier.clear();
    for (const item of next) {
      if (frontier.size >= 80) break;
      frontier.add(item);
    }
    if (frontier.size === 0) break;
  }

  return [...ordered];
}

// === Sözlük Yükleyici ve Önbellek ===

let dictData: Record<string, string> | null = null;
let foldedIndex: Map<string, string> | null = null;
let loadPromise: Promise<Record<string, string>> | null = null;

function buildFoldedIndex(dict: Record<string, string>): Map<string, string> {
  const idx = new Map<string, string>();
  for (const key of Object.keys(dict)) {
    const f = foldCircumflex(key);
    if (f !== key && !idx.has(f)) {
      idx.set(f, key);
    }
  }
  return idx;
}

/**
 * Birim testleri için bellek içi sözlük verisi yüklemeyi sağlar.
 */
export function setDictionaryForTest(mock: Record<string, string> | null): void {
  dictData = mock;
  foldedIndex = mock ? buildFoldedIndex(mock) : null;
  loadPromise = null;
}

export async function loadTurkishDictionary(): Promise<Record<string, string>> {
  if (dictData) return dictData;
  if (loadPromise) return loadPromise;

  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return {};
  }

  loadPromise = fetch('/dict/tr-dict.json', { cache: 'force-cache' })
    .then((res) => {
      if (!res.ok) throw new Error('Sözlük dosyası yüklenemedi');
      return res.json() as Promise<Record<string, string>>;
    })
    .then((data) => {
      dictData = data;
      foldedIndex = buildFoldedIndex(data);
      return data;
    })
    .catch(() => {
      loadPromise = null;
      return {};
    });

  return loadPromise;
}

function getExactDictEntry(
  dict: Record<string, string>,
  folded: Map<string, string> | null,
  candidate: string
): { key: string; meaning: string } | null {
  if (Object.prototype.hasOwnProperty.call(dict, candidate)) {
    return { key: candidate, meaning: dict[candidate] };
  }
  if (folded) {
    const mapped = folded.get(candidate);
    if (mapped && Object.prototype.hasOwnProperty.call(dict, mapped)) {
      return { key: mapped, meaning: dict[mapped] };
    }
  }
  return null;
}

/**
 * TDK biçimli sözlük tanımından kısa ve güvenilir eş anlamlı kelimeleri ayıklar.
 * Örn: "Çabuk, seri, süratli" → ["çabuk", "seri", "süratli"]
 * Örn: "... duyulan kıvanç durumu, mut (I), saadet, bahtiyarlık" → ["mut", "saadet", "bahtiyarlık"]
 */
export function extractSynonymsFromMeaning(
  term: string,
  meaning: string,
  dict?: Record<string, string>,
  customFolded?: Map<string, string> | null
): string[] {
  const termLower = foldCircumflex(term.toLocaleLowerCase('tr-TR'));
  const found: string[] = [];
  const seen = new Set<string>([termLower]);
  const fIdx = customFolded ?? foldedIndex;

  const clauses = meaning.split(/\s*;\s*/);
  for (let cIdx = 0; cIdx < clauses.length; cIdx++) {
    const cleaned = clauses[cIdx].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;

    const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) continue;

    // İlk 2 sesteş/anlam dışında tek kelimelik eski ikincil anlamları (ör. çevre → yağlık) atla
    const allShortWords =
      parts.every((p) => !p.includes(' ') && p.length >= 2 && p.length <= 20) &&
      (cIdx < 2 || clauses.length <= 2);

    const trailingCandidates: string[] = [];
    if (allShortWords) {
      for (const p of parts) trailingCandidates.push(p);
    } else {
      // Sağdan sola yürü: tanım cümleciğine (boşluk içeren kısma) ulaşınca dur.
      // Böylece "ticaret, sanayi, ... yerleşim alanı, kent, site" içinde yalnızca ["kent", "site"] alınır.
      for (let i = parts.length - 1; i >= 1; i--) {
        const piece = parts[i].replace(/^[.:\-–—\s]+|[.:\-–—\s]+$/g, '');
        if (!piece || piece.includes(' ')) break;
        trailingCandidates.push(piece);
      }
      trailingCandidates.reverse();
    }

    for (const rawPiece of trailingCandidates) {
      const piece = rawPiece.replace(/^[.:\-–—\s]+|[.:\-–—\s]+$/g, '');
      if (!piece || piece.includes(' ') || piece.length < 3 || piece.length > 22) continue;
      if (!/^[\p{L}]+$/u.test(piece)) continue;
      const lower = piece.toLocaleLowerCase('tr-TR');
      const folded = foldCircumflex(lower);
      if (seen.has(folded) || NOT_SYNONYM_WORDS.has(lower)) continue;
      if (lower.includes('karşıt')) continue;
      if (dict && !Object.prototype.hasOwnProperty.call(dict, lower)) {
        if (!fIdx?.has(folded)) continue;
      }
      seen.add(folded);
      found.push(lower);
      if (found.length >= 5) return found;
    }
  }

  return found;
}

/**
 * Verilen kelimeyi yerel Türkçe sözlükte (tam eşleşme + ek soyma/kök bulma ile) arar.
 */
export async function lookupTurkishWord(
  rawWord: string,
  extraSynonyms?: (word: string) => string[]
): Promise<DictLookupResult | null> {
  const dict = await loadTurkishDictionary();
  return lookupTurkishWordSync(rawWord, dict, extraSynonyms);
}

export function lookupTurkishWordSync(
  rawWord: string,
  dict: Record<string, string>,
  extraSynonyms?: (word: string) => string[]
): DictLookupResult | null {
  if (!dict || Object.keys(dict).length === 0) return null;

  const base = normalizeDictKey(rawWord);
  if (!base) return null;

  const activeFolded = dict === dictData ? foldedIndex : buildFoldedIndex(dict);
  const candidates = getTurkishStemCandidates(rawWord);

  // 1) Tam eşleşme
  const exact = getExactDictEntry(dict, activeFolded, base) ?? getExactDictEntry(dict, activeFolded, foldCircumflex(base));
  if (exact) {
    const syns = mergeSynonyms(
      exact.key,
      extraSynonyms?.(exact.key) ?? [],
      extractSynonymsFromMeaning(exact.key, exact.meaning, dict, activeFolded)
    );
    return {
      term: exact.key,
      meaning: exact.meaning,
      matchedBy: 'exact',
      synonyms: syns,
    };
  }

  // 2) Ek soyulmuş kök adayları — daha anlamlı ve uzun köklere öncelik ver
  const hasStrongVerbMarker =
    /(yor|makt|mekt|acak|ecek|mıştır|miştir|muştur|müştür|mış|miş|muş|müş|dılar|diler|tılar|tiler|dı|di|du|dü|tı|ti|tu|tü|arak|erek|ınca|ince|madan|meden|mak|mek|malı|meli|abilir|ebilir|amaz|emez|ıyor|iyor|uyor|üyor)/u.test(
      base
    );

  let bestHit: { key: string; meaning: string; score: number } | null = null;
  for (let i = 1; i < candidates.length; i++) {
    const cand = candidates[i];
    if (cand.length < 2) continue;
    const hit = getExactDictEntry(dict, activeFolded, cand);
    if (!hit) continue;

    // 2 harfli gerçek Türkçe kökler (ev, su, el, at, ok...) yalnızca açık ek zinciri varsa kabul edilir
    if (hit.key.length === 2) {
      const tail = base.slice(hit.key.length);
      const looksLikeReal2CharInflection =
        base.startsWith(hit.key) &&
        /^(lar|ler|ım|im|um|üm|ın|in|un|ün|da|de|ta|te|dan|den|tan|ten|na|ne|nı|ni|ya|ye|yı|yi|sı|si|su|sü|yla|yle|m|n|s|k|a|e|ı|i|u|ü)/u.test(
          tail
        );
      if (!looksLikeReal2CharInflection) continue;
    }

    const isInfinitive = hit.key.endsWith('mak') || hit.key.endsWith('mek');
    // Kelimede fiil eki yokken "-lamak/-lemek" gibi türemiş fiillere göre isim kökünü (ağaç, çocuk, koltuk) tercih et
    const verbPenalty = isInfinitive && !hasStrongVerbMarker ? -65 : 0;
    const nounBonus = !isInfinitive && !hasStrongVerbMarker && base.startsWith(hit.key) ? 14 : 0;
    const ratio = hit.key.length / base.length;
    const lengthScore =
      hit.key.length * 10 + (isInfinitive && hasStrongVerbMarker ? 8 : 0) + verbPenalty + nounBonus + ratio * 15 - i * 0.25;
    if (!bestHit || lengthScore > bestHit.score) {
      bestHit = { key: hit.key, meaning: hit.meaning, score: lengthScore };
    }
  }

  if (!bestHit) return null;

  const rootSyns = extraSynonyms?.(bestHit.key) ?? [];
  const syns = mergeSynonyms(
    bestHit.key,
    rootSyns.length > 0 ? rootSyns : extraSynonyms?.(base) ?? [],
    extractSynonymsFromMeaning(bestHit.key, bestHit.meaning, dict, activeFolded)
  );

  return {
    term: bestHit.key,
    meaning: bestHit.meaning,
    matchedBy: 'stem',
    root: bestHit.key,
    synonyms: syns,
  };
}

function mergeSynonyms(term: string, curated: string[], fromDict: string[]): string[] {
  const termFolded = foldCircumflex(term.toLocaleLowerCase('tr-TR'));
  const seen = new Set<string>([termFolded]);
  const out: string[] = [];
  for (const s of [...curated, ...fromDict]) {
    const clean = s.trim().toLocaleLowerCase('tr-TR');
    if (!clean) continue;
    const f = foldCircumflex(clean);
    if (seen.has(f)) continue;
    seen.add(f);
    out.push(clean);
    if (out.length >= 5) break;
  }
  return out;
}

/**
 * Herhangi bir kullanıcı metninden gerçek yerel Türkçe sözlük kullanarak
 * hem zengin sözlük (terim + tanım) hem de eş anlamlı kelime listesini çıkarır.
 */
export async function extractRichTextVocabulary(
  text: string,
  existingGlossary: GlossaryItem[],
  getCuratedSynonyms: (word: string) => string[]
): Promise<{ glossary: GlossaryItem[]; synonyms: SynonymItem[] }> {
  const dict = await loadTurkishDictionary();
  const hasDict = Object.keys(dict).length > 0;

  const glossary: GlossaryItem[] = [...existingGlossary];
  const seenGlossary = new Set(
    existingGlossary.map((g) => foldCircumflex(g.term.toLocaleLowerCase('tr-TR')))
  );

  const synonyms: SynonymItem[] = [];
  const seenSynRoots = new Set<string>();

  const tokens = text
    .split(/[^\p{L}’'\-]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 4);

  const seenSurface = new Set<string>();
  const uniqueWords: string[] = [];
  for (const tok of tokens) {
    const norm = normalizeDictKey(tok);
    if (!norm || norm.length < 4 || STOPWORDS.has(norm)) continue;
    // Özel isim olma olasılığı yüksek ortada büyük harfli kelimeleri eş anlamlı listesinde atla
    if (seenSurface.has(norm)) continue;
    seenSurface.add(norm);
    uniqueWords.push(norm);
  }

  // Önce tüm benzersiz kelimelerden eş anlamlı ve sözlük adaylarını topla
  const glossaryCandidates: Array<{ term: string; meaning: string; score: number }> = [];

  for (const word of uniqueWords) {
    const curatedSyns = getCuratedSynonyms(word);
    const dictHit = hasDict ? lookupTurkishWordSync(word, dict, getCuratedSynonyms) : null;

    const root = dictHit?.term ?? word;
    const rootFolded = foldCircumflex(root);

    // 1) Eş anlamlı listesi (kök eşleştiyse çekimli yerine kök eş anlamlılarını öne al)
    const rootCurated = getCuratedSynonyms(root);
    const combinedSyns = mergeSynonyms(
      root,
      dictHit ? [...(dictHit.synonyms ?? []), ...rootCurated] : curatedSyns,
      []
    );
    if (combinedSyns.length > 0 && !seenSynRoots.has(rootFolded)) {
      seenSynRoots.add(rootFolded);
      synonyms.push({
        word: word[0].toLocaleUpperCase('tr-TR') + word.slice(1),
        root,
        synonyms: combinedSyns,
        meaning: dictHit?.meaning,
      });
    }

    // 2) Sözlük adayları (uzun ve bilgilendirici tanımlı kelimelere öncelik ver)
    if (dictHit && !seenGlossary.has(rootFolded) && root.length >= 5) {
      const hasRichDef = dictHit.meaning.length >= 18;
      const score = root.length * 2 + (hasRichDef ? 8 : 0) + (word.length >= 7 ? 5 : 0);
      glossaryCandidates.push({
        term: root[0].toLocaleUpperCase('tr-TR') + root.slice(1),
        meaning: dictHit.meaning,
        score,
      });
      seenGlossary.add(rootFolded);
    }
  }

  // En bilgilendirici sözlük maddelerini ekle (toplam en fazla 10 madde)
  glossaryCandidates.sort((a, b) => b.score - a.score);
  for (const cand of glossaryCandidates) {
    if (glossary.length >= 10) break;
    glossary.push({ term: cand.term, meaning: cand.meaning });
  }

  // Eş anlamlı listesinde kürasyon eşleşmelerini öne al
  synonyms.sort((a, b) => {
    const aCur = getCuratedSynonyms(a.word.toLocaleLowerCase('tr-TR')).length > 0 || getCuratedSynonyms(a.root).length > 0 ? 1 : 0;
    const bCur = getCuratedSynonyms(b.word.toLocaleLowerCase('tr-TR')).length > 0 || getCuratedSynonyms(b.root).length > 0 ? 1 : 0;
    if (bCur !== aCur) return bCur - aCur;
    return b.synonyms.length - a.synonyms.length;
  });

  return {
    glossary,
    synonyms: synonyms.slice(0, 16),
  };
}
