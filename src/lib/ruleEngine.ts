import {
  GlossaryItem,
  QuizQuestion,
  SimplifiedItem,
  SimplifyLevel,
  SimplificationResult,
  SummaryResult,
  WordDefinition,
} from './types';
import { countWords, normalizeTurkishWord, splitIntoSentences } from './textUtils';

/**
 * Bu modül yalnızca yerel LLM sunucusu (llama.cpp / FastAPI) bağlı olmadığında
 * devreye giren KURAL TABANLI ÖNİZLEME / FALLBACK katmanıdır.
 * Çıktılar arayüzde her zaman "Kural motoru (önizleme)" etiketiyle gösterilir.
 */

const TERM_GLOSSARY: Record<string, { meaning: string; example: string }> = {
  fotosentez: {
    meaning: 'Bitkilerin güneş ışığı, su ve karbondioksit kullanarak kendi besinini üretme sürecidir.',
    example: 'Yapraklar gündüz güneş ışığıyla fotosentez yapar.',
  },
  klorofil: {
    meaning: 'Bitkilere yeşil rengini veren ve güneş ışığını yakalayan doğal maddedir.',
    example: 'Klorofil sayesinde yapraklar yeşil görünür.',
  },
  stoma: {
    meaning: 'Yaprakların altında bulunan ve gaz alışverişini sağlayan çok küçük gözeneklerdir.',
    example: 'Bitki, stoma adı verilen gözeneklerden hava alır.',
  },
  karbondioksit: {
    meaning: 'Canlıların solunumla dışarı verdiği ve bitkilerin besin yaparken kullandığı gazdır.',
    example: 'Bitkiler havadaki karbondioksit gazını içine çeker.',
  },
  oksijen: {
    meaning: 'İnsanların ve hayvanların yaşamak için nefes alırken içine çektiği gazdır.',
    example: 'Ağaçlar havaya temiz oksijen verir.',
  },
  glikoz: {
    meaning: 'Bitkilerin büyümek ve enerji elde etmek için ürettiği basit şeker türüdür.',
    example: 'Fotosentez sonucunda yaprakta glikoz oluşur.',
  },
  kervansaray: {
    meaning: 'Eski ticaret yollarında yolcuların ve tüccarların güvenle konakladığı büyük taş yapıdır.',
    example: 'Tüccarlar geceyi sağlam duvarlı kervansarayda geçirdi.',
  },
  güzergâh: {
    meaning: 'Bir yolculuk sırasında izlenen yol veya rota demektir.',
    example: 'İpek Yolu önemli bir ticaret güzergâhıydı.',
  },
  tüccar: {
    meaning: 'Mal alıp satarak ticaret yapan kişidir.',
    example: 'Tüccarlar kumaş ve baharat taşıyordu.',
  },
  misafirperverlik: {
    meaning: 'Gelen konuklara güler yüzlü, cömert ve özenli davranma tutumudur.',
    example: 'Anadolu’da misafirperverlik çok önemli bir değerdir.',
  },
  anıtsal: {
    meaning: 'Büyüklüğü ve görünüşüyle dikkat çeken, anıt gibi görkemli yapı özelliğidir.',
    example: 'Kervansarayın anıtsal giriş kapısı taş oymalarla süslüdür.',
  },
  medrese: {
    meaning: 'Eski dönemlerde bilim ve eğitim verilen okul yapısıdır.',
    example: 'Ticaretin artmasıyla şehirlerde yeni medreseler açıldı.',
  },
  anlatıcı: {
    meaning: 'Bir hikâyeyi, romanı veya mektubu okuyucuya aktaran sese verilen addır.',
    example: 'Bu mektupta anlatıcı duygularını açıkça paylaşıyor.',
  },
  monolog: {
    meaning: 'Bir kişinin kendi kendine veya karşısındakine kesintisiz konuşma biçimidir.',
    example: 'Mektup, karakterin iç monologunu yakından gösterir.',
  },
  metafor: {
    meaning: 'Bir şeyi daha iyi anlatmak için onu benzer başka bir şeye benzeterek kullanmaktır.',
    example: 'Yalnızlığı kış penceresine benzetmek bir metafordur.',
  },
  üslup: {
    meaning: 'Bir yazarın kelimeleri seçme ve cümleleri kurma biçimidir.',
    example: 'Yazarın sade üslubu metni kolay okunur kılar.',
  },
  kurmaca: {
    meaning: 'Gerçekten yaşanmamış, yazarın hayal gücüyle oluşturduğu hikâye dünyasıdır.',
    example: 'Romanlar çoğunlukla kurmaca olaylara dayanır.',
  },
  nesnel: {
    meaning: 'Kişisel duygulardan uzak, herkese göre aynı olan tarafsız bakış açısıdır.',
    example: 'Bilim insanları deney sonuçlarına nesnel yaklaşır.',
  },
  bağlam: {
    meaning: 'Bir kelimenin içinde geçtiği cümle ve durumla kazandığı anlam çevresidir.',
    example: 'Bilinmeyen kelimenin anlamını bağlamdan bulabiliriz.',
  },
  disleksi: {
    meaning: 'Okuma ve yazma sırasında harfleri veya heceleri işlemlemeyi zorlaştıran öğrenme farklılığıdır.',
    example: 'Disleksi zekâ ile ilgili değil, farklı bir okuma biçimidir.',
  },
  kısa: {
    meaning: 'Uzunluğu az olan, çabuk okunup anlaşılan anlamındadır.',
    example: 'Kısa cümleler okumayı kolaylaştırır.',
  },
};

const LEVEL_2_SYNONYMS: Array<[RegExp, string]> = [
  [/\bvazgeçilmez\b/gi, 'çok önemli'],
  [/\bgüzergâh\b/gi, 'yol'],
  [/\bgüzergah\b/gi, 'yol'],
  [/\bgörkemli\b/gi, 'büyük'],
  [/\bkanıtlamaktadır\b/gi, 'gösteriyor'],
  [/\bgözlemledik\b/gi, 'gördük'],
  [/\bmikroskop yardımıyla\b/gi, 'mikroskopla'],
  [/\bdoğrudan\b/gi, 'hemen'],
  [/\bkarşılık geliyordu\b/gi, 'denk geliyordu'],
  [/\bayrımı yapılmaksızın\b/gi, 'ayırmadan'],
  [/\bortaya koymaktadır\b/gi, 'gösteriyor'],
  [/\bbarındırıyordu\b/gi, 'taşıyordu'],
  [/\byönelik\b/gi, 'için'],
  [/\bderinlikli biçimde\b/gi, 'yakından'],
  [/\bfarklı coğrafyalardan\b/gi, 'başka yerlerden'],
  [/\bzamanla\b/gi, 'yavaşça'],
  [/\baksine\b/gi, 'tam tersine'],
  [/\bsürdürmektedir\b/gi, 'devam ediyor'],
  [/\bbulunmaktadır\b/gi, 'vardır'],
  [/\bbulunur\b/gi, 'vardır'],
  [/\baktarılır\b/gi, 'anlatılır'],
  [/\byapılmaktadır\b/gi, 'yapılıyor'],
  [/\bgibi görünse de\b/gi, 'gibi dursa da'],
  [/\bneşesiz\b/gi, 'üzgün'],
  [/\btereddütleri\b/gi, 'kararsızlıkları'],
  [/\bpasif bir dinleyicisi\b/gi, 'sadece izleyen biri'],
  [/\bsomut ve dokunulabilir\b/gi, 'açık ve net'],
  [/\bihtiyacı vardır\b/gi, 'gerekir'],
  [/\bmuhtaçtır\b/gi, 'gerekir'],
  [/\bçeşitli\b/gi, 'farklı'],
  [/\bneticede\b/gi, 'sonuçta'],
  [/\bböylece\b/gi, 'bu yüzden'],
  [/\bne var ki\b/gi, 'ama'],
  [/\bbuna rağmen\b/gi, 'yine de'],
  [/\bayrıca\b/gi, 'bir de'],
  [/\büstelik\b/gi, 'hem de'],
  [/\bkısacası\b/gi, 'özetle'],
];

const LEVEL_3_REWRITES: Array<[RegExp, string]> = [
  [/\badı verilir\b/gi, 'denir'],
  [/\bkullanılarak\b/gi, 'ile'],
  [/\byardımıyla\b/gi, 'ile'],
  [/\bsağlanmasını sağlamak isteyen\b/gi, 'güvenli olmasını isteyen'],
  [/\binşa ettirdi\b/gi, 'yaptırdı'],
  [/\bsunuluyordu\b/gi, 'veriliyordu'],
  [/\bkaleme alan kişinin\b/gi, 'yazan kişinin'],
  [/\bbaşvurulan bu yöntemde\b/gi, 'bu yolda'],
  [/\banlamın inşasına\b/gi, 'anlam kurmaya'],
  [/\baktif biçimde katılır\b/gi, 'etkin olarak katılır'],
  [/\btespit etmek\b/gi, 'bulmak'],
  [/\byalnızca\b/gi, 'sadece'],
  [/\bgerçekten\b/gi, 'tam'],
  [/\bdondurucu soğuğundan\b/gi, 'çok soğuk havasından'],
  [/\bkendi kendine yeten\b/gi, 'ihtiyacını kendi karşılayan'],
  [/\bamaçlayan köklü bir\b/gi, 'hedefleyen güçlü bir'],
  [/\byakınlık duygusu yaratır\b/gi, 'yakınlık hissi verir'],
  [/\bdüşünme alanı olarak\b/gi, 'düşünme yeri olarak'],
  [/\bsürecinde\b/gi, 'sırasında'],
  [/\bnedeni de yine\b/gi, 'sebebi de'],
  [/\bönemli bir yere sahiptir\b/gi, 'çok önemlidir'],
];

/**
 * Uzun Türkçe cümleyi bağlaçlardan veya virgülden 12 kelimeyi geçmeyecek kısa cümlelere böler.
 */
function splitLongSentence(sentence: string, maxWords = 12): string[] {
  const clean = sentence.trim();
  if (countWords(clean) <= maxWords) {
    return [ensureCapitalAndPeriod(clean)];
  }

  // Bağlaç ve noktalama sınırlarından böl
  const segments = clean
    .split(/(?:;\s*|\s*:\s*|\s+(?:ancak|fakat|ama|çünkü|böylece|ayrıca|üstelik|yani|ne var ki|buna rağmen)\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const pieces: string[] = [];
  for (const seg of segments) {
    if (countWords(seg) <= maxWords) {
      pieces.push(seg);
      continue;
    }

    // Hâlâ uzunsa virgülden böl
    const commaParts = seg.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
    let current = '';
    for (const part of commaParts) {
      const candidate = current ? `${current}, ${part}` : part;
      if (countWords(candidate) <= maxWords) {
        current = candidate;
      } else {
        if (current) pieces.push(current);
        if (countWords(part) > maxWords) {
          // Çok uzun tek parçayı kelime sınırından güvenli biçimde ikiye böl
          const words = part.split(/\s+/);
          for (let i = 0; i < words.length; i += maxWords) {
            pieces.push(words.slice(i, i + maxWords).join(' '));
          }
          current = '';
        } else {
          current = part;
        }
      }
    }
    if (current) pieces.push(current);
  }

  return pieces.map((p) => ensureCapitalAndPeriod(p));
}

function ensureCapitalAndPeriod(sentence: string): string {
  let s = sentence.trim().replace(/[,;:]+$/, '').trim();
  if (!s) return '';
  s = s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
  if (!/[.!?…]$/.test(s)) {
    s += '.';
  }
  return s;
}

function applyRulesToText(sentence: string, level: SimplifyLevel): string {
  let out = sentence.trim();

  // Seviye 1: Bağlaç sadeleştirme + cümle bölme
  out = out.replace(/\bve aynı zamanda\b/gi, 've');
  out = out.replace(/\bher ne kadar\b/gi, '');
  out = out.replace(/\bdolayısıyla\b/gi, 'bu yüzden');
  out = out.replace(/\bancak\b/gi, 'ama');
  out = out.replace(/\bfakat\b/gi, 'ama');

  if (level >= 2) {
    for (const [pattern, replacement] of LEVEL_2_SYNONYMS) {
      out = out.replace(pattern, replacement);
    }
  }

  if (level >= 3) {
    for (const [pattern, replacement] of LEVEL_3_REWRITES) {
      out = out.replace(pattern, replacement);
    }
  }

  out = out.replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  const limit = level === 1 ? 13 : level === 2 ? 12 : 11;
  return splitLongSentence(out, limit).join(' ');
}

function extractGlossaryFromText(text: string): GlossaryItem[] {
  const lower = text.toLocaleLowerCase('tr-TR');
  const found: GlossaryItem[] = [];
  const seen = new Set<string>();

  for (const [term, info] of Object.entries(TERM_GLOSSARY)) {
    if (term === 'kısa' || term === 'disleksi') continue;
    const regex = new RegExp(`\\b${term}`, 'i');
    if (regex.test(lower) && !seen.has(term)) {
      seen.add(term);
      found.push({
        term: term[0].toLocaleUpperCase('tr-TR') + term.slice(1),
        meaning: info.meaning,
      });
    }
  }

  return found.slice(0, 8);
}

/**
 * Kural motoru ile metni cümle cümle sadeleştirir ve akış (callback) desteği sunar.
 */
export async function simplifyWithRuleEngine(
  text: string,
  level: SimplifyLevel,
  qualityMode: boolean,
  onProgress?: (current: number, total: number, partial: SimplifiedItem[]) => void,
  signal?: AbortSignal
): Promise<SimplificationResult> {
  const sentences = splitIntoSentences(text);
  const items: SimplifiedItem[] = [];

  for (let i = 0; i < sentences.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('İşlem durduruldu', 'AbortError');
    }

    const original = sentences[i];
    let simplified = applyRulesToText(original, level);

    // Kalite modu ikinci geçiş: olgu / sayı koruma kontrolü
    if (qualityMode) {
      const origNumbers = original.match(/\d+/g) ?? [];
      for (const num of origNumbers) {
        if (!simplified.includes(num)) {
          simplified = `${simplified} (${num} bilgisini koru.)`;
        }
      }
    }

    items.push({ original, simplified });
    if (onProgress) {
      onProgress(i + 1, sentences.length, [...items]);
    }

    // Streaming hissini korumak için kısa, kesilebilir gecikme (büyük metinde hızlanır)
    const delay = sentences.length > 25 ? 18 : 65;
    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(resolve, delay);
      signal?.addEventListener(
        'abort',
        () => {
          window.clearTimeout(t);
          reject(new DOMException('İşlem durduruldu', 'AbortError'));
        },
        { once: true }
      );
    });
  }

  return {
    items,
    glossary: extractGlossaryFromText(text),
    level,
    engine: 'rule-fallback',
    engineLabel: 'Kural motoru (önizleme)',
    warnings: [
      'Bu çıktı yerel LLM bağlı olmadığı için kural tabanlı önizleme motoruyla üretildi.',
    ],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Metinden yalnızca olgusal 3-5 kısa cümlelik özet üretir.
 */
export function summarizeWithRuleEngine(text: string): SummaryResult {
  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) {
    return { summary_sentences: [], engine: 'rule-fallback' };
  }

  // İlk, orta ve son önemli cümlelerden 4 kısa olgusal cümle seç
  const indices = new Set<number>([0]);
  if (sentences.length >= 3) indices.add(Math.floor(sentences.length * 0.3));
  if (sentences.length >= 5) indices.add(Math.floor(sentences.length * 0.62));
  if (sentences.length >= 2) indices.add(sentences.length - 1);

  const chosen = [...indices]
    .sort((a, b) => a - b)
    .slice(0, 5)
    .map((idx) => {
      const simplified = applyRulesToText(sentences[idx], 2);
      const firstShort = splitIntoSentences(simplified)[0] ?? simplified;
      const words = firstShort.split(/\s+/);
      if (words.length > 12) {
        return ensureCapitalAndPeriod(words.slice(0, 12).join(' '));
      }
      return firstShort;
    })
    .filter(Boolean);

  return {
    summary_sentences: chosen.slice(0, 5),
    engine: 'rule-fallback',
  };
}

/**
 * Bağlama göre 10 yaşındaki bir çocuğun anlayacağı kısa sözlük tanımı döndürür.
 */
export function defineWordWithRuleEngine(word: string, sentence: string): WordDefinition {
  const base = normalizeTurkishWord(word);

  // Doğrudan veya kök eşleşmesi ara
  let matchedKey: string | null = null;
  if (TERM_GLOSSARY[base]) {
    matchedKey = base;
  } else {
    for (const key of Object.keys(TERM_GLOSSARY)) {
      if (key.length >= 4 && base.startsWith(key)) {
        matchedKey = key;
        break;
      }
    }
  }

  if (matchedKey) {
    const entry = TERM_GLOSSARY[matchedKey];
    return {
      word: word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''),
      sentence,
      meaning: entry.meaning,
      example: entry.example,
      engine: 'rule-fallback',
    };
  }

  const cleanWord = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const shortSentence = sentence.trim().slice(0, 140);
  return {
    word: cleanWord,
    sentence,
    meaning: `"${cleanWord}" bu cümlede metnin anlattığı olayı ya da özelliği açıklamak için kullanılan bir kelimedir. Kural motoru (önizleme) yalnızca temel kavram sözlüğünü içerir; ayrıntılı tanım için yerel LLM bağlayabilirsin.`,
    example: shortSentence ? `Metindeki kullanım: ${shortSentence}` : `${cleanWord} kelimesini cümlede tekrar okuyalım.`,
    engine: 'rule-fallback',
  };
}

/**
 * Metne dayalı 5 çoktan seçmeli soru üretir (JSON şemalı).
 * Bilinen 3 örnek metin için tamamen metne dayalı, özgün ve yüksek kaliteli sorular;
 * diğer metinler için metnin kendi cümlelerinden dinamik çıkarımlı sorular üretir.
 */
export function generateQuizWithRuleEngine(text: string, textId: string): QuizQuestion[] {
  if (textId === 'sample-fen-fotosentez') {
    return [
      {
        q: 'Bitkilerin kendi besinini üretmesi sürecine ne ad verilir?',
        options: ['Fotosentez', 'Solunum', 'Buharlaşma', 'Erime'],
        answer_index: 0,
        explanation: 'Metinde bitkilerin ışıkla besin üretme sürecine fotosentez adı verildiği yazıyor.',
      },
      {
        q: 'Bitkinin besin yapabilmesi için hangi üç temel malzeme gerekir?',
        options: [
          'Güneş ışığı, su ve karbondioksit',
          'Toprak, rüzgâr ve tuz',
          'Oksijen, buz ve şeker',
          'Gölge, taş ve yağmur',
        ],
        answer_index: 0,
        explanation: 'Metne göre üç temel malzeme güneş ışığı, su ve havadaki karbondioksittir.',
      },
      {
        q: 'Yapraklara yeşil rengini veren ve güneş ışığını yakalayan madde hangisidir?',
        options: ['Glikoz', 'Klorofil', 'Stoma', 'Oksijen'],
        answer_index: 1,
        explanation: 'Klorofil maddesi yaprağa yeşil rengini verir ve güneş ışığını yakalar.',
      },
      {
        q: 'Bitkiler fotosentez sırasında dışarıya hangi gazı verir?',
        options: ['Karbondioksit', 'Azot', 'Oksijen', 'Duman'],
        answer_index: 2,
        explanation: 'Metinde bitkilerin bu işlem sırasında dışarıya oksijen gazı verdiği belirtiliyor.',
      },
      {
        q: 'Sınıftaki deneyde karanlık dolaba konulan bitkiye bir hafta sonra ne oldu?',
        options: [
          'Daha hızlı çiçek açtı',
          'Yaprakları sararmaya başladı',
          'Boyu iki kat uzadı',
          'Rengi maviye döndü',
        ],
        answer_index: 1,
        explanation: 'Karanlıktaki bitkinin sararmaya başladığı, güneşli pencere önündeki bitkinin ise yeşil kaldığı gözlemlendi.',
      },
    ];
  }

  if (textId === 'sample-tarih-kervansaray') {
    return [
      {
        q: 'Anadolu Selçuklu Devleti kervansarayları neden yaptırdı?',
        options: [
          'Tüccarların güvenle konaklaması için',
          'Denizde gemi üretmek için',
          'Sadece müze açmak için',
          'Kral sarayı olarak kullanmak için',
        ],
        answer_index: 0,
        explanation: 'Metne göre kervansaraylar, uzun yolculuk yapan tüccarların güvenle konaklaması için inşa edildi.',
      },
      {
        q: 'Kervansaraylar arasındaki mesafe genellikle ne kadar planlanırdı?',
        options: ['5 ile 10 km', '30 ile 40 km', '100 ile 120 km', '200 ile 250 km'],
        answer_index: 1,
        explanation: 'Otuz ile kırk kilometre, yüklü bir kervanın bir günlük güvenli yolculuk mesafesiydi.',
      },
      {
        q: 'Yolcular kervansaraydaki temel hizmetlerden kaç gün ücretsiz yararlanabiliyordu?',
        options: ['1 gün', '3 gün', '10 gün', '30 gün'],
        answer_index: 1,
        explanation: 'Hizmetlerin büyük bölümü üç gün boyunca hiçbir ücret alınmadan sunuluyordu.',
      },
      {
        q: 'Sultanhanı Kervansarayı hangi yılda tamamlanmıştır?',
        options: ['1071', '1229', '1453', '1923'],
        answer_index: 1,
        explanation: 'Metinde Sultanhanı Kervansarayının 1229 yılında tamamlandığı açıkça yazıyor.',
      },
      {
        q: 'Sonraki yüzyıllarda kara kervanlarının eski yoğunluğunu kaybetmesinin nedeni nedir?',
        options: [
          'Kışların daha sıcak geçmesi',
          'Deniz ticaret yollarının önem kazanması',
          'Atların kullanılmaktan vazgeçilmesi',
          'Taş yapıların yasaklanması',
        ],
        answer_index: 1,
        explanation: 'Deniz ticaret yollarının önem kazanmasıyla kara kervanlarının yoğunluğu azalmıştır.',
      },
    ];
  }

  if (textId === 'sample-edebiyat-mektup') {
    return [
      {
        q: 'Metne göre insan hafızası geçen zamanı nasıl saklar?',
        options: [
          'Saat vuruşları gibi ölçerek',
          'Zihinde bıraktığı duygusal izlerle',
          'Sadece takvim tarihleriyle',
          'Fotoğrafları sayarak',
        ],
        answer_index: 1,
        explanation: 'İlk cümlede hafızanın zamanı duygusal izlerle sakladığı ifade edilir.',
      },
      {
        q: 'Kurmaca bir mektupta okuyucu neden metnin aktif bir parçası olur?',
        options: [
          'Satır aralarındaki boşlukları doldurduğu için',
          'Metni hızlıca atladığı için',
          'Yalnızca sayfa numaralarına baktığı için',
          'Kelimeleri ezberlediği için',
        ],
        answer_index: 0,
        explanation: 'Okuyucu satır aralarındaki boşlukları doldururken anlamın kurulmasına aktif katılır.',
      },
      {
        q: 'Yalnızlığı "kış ortasında açık kalmış bir pencereye" benzetmek hangi söz sanatına örnektir?',
        options: ['Metafor', 'Sayma', 'Özet', 'Alıntı'],
        answer_index: 0,
        explanation: 'Soyut bir duyguyu somut bir imgeyle anlatmak metinde metafor olarak açıklanmıştır.',
      },
      {
        q: 'Metinde uzun ve mecazlı cümleleri anlamak için hangi okuma stratejisi öneriliyor?',
        options: [
          'Cümleyi küçük parçalara ayırmak',
          'Zor cümleyi tamamen silmek',
          'Hiç durmadan hızlı okumak',
          'Sadece son cümleye bakmak',
        ],
        answer_index: 0,
        explanation: 'Uzun cümleleri zihinde küçük parçalara ayırmak anlamayı kolaylaştırır ve zevki derinleştirir.',
      },
      {
        q: 'Yazar mektup geleneğini yeniden düşünmenin bize neyi hatırlattığını söylüyor?',
        options: [
          'Daha hızlı mesaj yazmayı',
          'Yavaşlamayı ve dikkatle dinlemeyi',
          'Daha kısa kâğıt kullanmayı',
          'Yalnızca resimli kart göndermeyi',
        ],
        answer_index: 1,
        explanation: 'Metnin son bölümüne göre mektup geleneği yavaşlamayı ve dikkatle dinlemeyi hatırlatır.',
      },
    ];
  }

  // Kullanıcı tarafından girilen özel metinler için cümle tabanlı dinamik soru üretimi
  const sentences = splitIntoSentences(text).filter((s) => countWords(s) >= 5);
  const questions: QuizQuestion[] = [];
  const allWords = text
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
    .filter((w) => w.length >= 5);

  const uniqueWords = [...new Set(allWords)];
  const step = Math.max(1, Math.floor(sentences.length / 5));

  for (let i = 0; i < Math.min(5, sentences.length); i++) {
    const sentence = sentences[Math.min(sentences.length - 1, i * step)];
    const wordsInSentence = sentence
      .split(/\s+/)
      .map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
      .filter((w) => w.length >= 5);
    const target = wordsInSentence[Math.floor(wordsInSentence.length / 2)] ?? wordsInSentence[0];
    if (!target) continue;

    const blanked = sentence.replace(target, '_______');
    const distractors = uniqueWords
      .filter((w) => w.toLocaleLowerCase('tr-TR') !== target.toLocaleLowerCase('tr-TR'))
      .slice(i * 3, i * 3 + 3);

    while (distractors.length < 3) {
      distractors.push(['örnek', 'kavram', 'bilgi', 'durum'][distractors.length]);
    }

    const answerIdx = i % 4;
    const options = [...distractors.slice(0, 3)];
    options.splice(answerIdx, 0, target);

    questions.push({
      q: `Metne göre boşluğa hangi kelime gelmelidir? "${blanked}"`,
      options,
      answer_index: answerIdx,
      explanation: `Metindeki özgün ifade şöyledir: "${sentence}"`,
    });
  }

  return questions.slice(0, 5);
}

/**
 * Quiz JSON çıktısını şema açısından doğrular (LLM yanıtları için de kullanılır).
 */
export function validateQuizJson(raw: unknown): QuizQuestion[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { questions?: unknown };
  if (!Array.isArray(obj.questions) || obj.questions.length === 0) return null;

  const valid: QuizQuestion[] = [];
  for (const item of obj.questions) {
    if (!item || typeof item !== 'object') return null;
    const q = item as Record<string, unknown>;
    if (
      typeof q.q !== 'string' ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      !q.options.every((o) => typeof o === 'string') ||
      typeof q.answer_index !== 'number' ||
      q.answer_index < 0 ||
      q.answer_index > 3
    ) {
      return null;
    }
    valid.push({
      q: q.q,
      options: q.options as string[],
      answer_index: q.answer_index,
      explanation: typeof q.explanation === 'string' ? q.explanation : 'Bu yanıt metindeki bilgiden çıkarılmıştır.',
    });
  }
  return valid;
}
