import {
  GlossaryItem,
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
 *
 * Genel kural: Emin olmadığın kuralı silmek, yanlış değiştirmekten iyidir.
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

// Türkçe güvenli kelime sınırı: ASCII \b yerine Unicode harf/rakam denetimi kullanır.
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function trWordRegex(phrase: string, suffix = ''): RegExp {
  return new RegExp(
    String.raw`(?<![\p{L}\p{N}])${escapeRegex(phrase)}(?![\p{L}\p{N}])${suffix}`,
    'giu'
  );
}

// Türkçe güvenli terim eşleştirme: ASCII \b KULLANILMAZ.
// Kök eşleşmesi serbest (fotosentez → fotosentezin); önek yanlış eşleşmesi yasak.
export function termExistsInText(term: string, lowerText: string): boolean {
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${escapeRegex(term)}`, 'iu').test(lowerText);
}

// Fisher-Yates yerinde karıştırma
export function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Emin olmadığın kuralı silmek, yanlış değiştirmekten iyidir.
// Yalnızca anlamı ve dilbilgisini bozmayan, örnek metinlerle sınırlı olmayan geniş günlük Türkçe eş anlamlı çiftleri.
const LEVEL_2_SYNONYM_PAIRS: Array<[string, string]> = [
  // Bağlaçlar ve söylem belirteçleri
  ['çeşitli', 'farklı'],
  ['muhtelif', 'farklı'],
  ['dolayısıyla', 'bu yüzden'],
  ['bu nedenle', 'bu yüzden'],
  ['bu sebeple', 'bu yüzden'],
  ['böylece', 'bu yüzden'],
  ['zira', 'çünkü'],
  ['ne var ki', 'ama'],
  ['lakin', 'ama'],
  ['oysa', 'ama'],
  ['halbuki', 'ama'],
  ['hâlbuki', 'ama'],
  ['buna rağmen', 'yine de'],
  ['bununla birlikte', 'yine de'],
  ['bunun yanı sıra', 'ayrıca'],
  ['ayrıca', 'bir de'],
  ['üstelik', 'hem de'],
  ['kısacası', 'özetle'],
  ['neticede', 'sonuçta'],
  ['netice olarak', 'sonuçta'],
  ['sonuç olarak', 'sonuçta'],
  ['mesela', 'örneğin'],
  ['bilhassa', 'özellikle'],
  ['ekseriyetle', 'çoğunlukla'],
  ['umumiyetle', 'genellikle'],
  ['genellikle', 'çoğunlukla'],
  ['nadiren', 'seyrek'],
  ['derhal', 'hemen'],
  ['derhâl', 'hemen'],
  ['nihayet', 'sonunda'],
  ['nihayetinde', 'sonunda'],
  ['evvela', 'önce'],
  ['ilk önce', 'önce'],
  ['aksine', 'tersine'],
  ['şayet', 'eğer'],
  ['mademki', 'madem'],
  ['esasen', 'aslında'],
  ['hakikaten', 'gerçekten'],
  ['mutlaka', 'kesinlikle'],
  ['elbette', 'tabii'],
  ['muhakkak', 'kesin'],
  ['ihtimalen', 'belki'],
  ['galiba', 'sanırım'],
  ['adeta', 'sanki'],
  ['âdeta', 'sanki'],
  // Sık kullanılan sıfatlar
  ['mühim', 'önemli'],
  ['ehemmiyetli', 'önemli'],
  ['vazgeçilmez', 'çok önemli'],
  ['kıymetli', 'değerli'],
  ['faydalı', 'yararlı'],
  ['zaruri', 'gerekli'],
  ['elzem', 'gerekli'],
  ['lüzumlu', 'gerekli'],
  ['zorunlu', 'gerekli'],
  ['kâfi', 'yeterli'],
  ['kafi', 'yeterli'],
  ['muazzam', 'çok büyük'],
  ['devasa', 'çok büyük'],
  ['ufak', 'küçük'],
  ['süratli', 'hızlı'],
  ['yegâne', 'tek'],
  ['yegane', 'tek'],
  ['müşkül', 'zor'],
  ['çetin', 'zor'],
  ['meşakkatli', 'zor'],
  ['zahmetsiz', 'kolay'],
  ['aşikar', 'açık'],
  ['âşikâr', 'açık'],
  ['muğlak', 'belirsiz'],
  ['meçhul', 'bilinmeyen'],
  ['kadim', 'çok eski'],
  ['asırlık', 'çok eski'],
  ['çağdaş', 'modern'],
  ['güncel', 'yeni'],
  ['hakiki', 'gerçek'],
  ['suni', 'yapay'],
  ['tuhaf', 'garip'],
  ['acayip', 'garip'],
  ['nadide', 'nadir'],
  ['ender', 'nadir'],
  ['mütevazı', 'alçakgönüllü'],
  ['cesur', 'yürekli'],
  ['azimli', 'kararlı'],
  ['gayretli', 'çalışkan'],
  ['zeki', 'akıllı'],
  ['kabiliyetli', 'yetenekli'],
  ['mahir', 'becerikli'],
  ['meşhur', 'ünlü'],
  ['tanınmış', 'ünlü'],
  ['yoksul', 'fakir'],
  ['varlıklı', 'zengin'],
  ['müsait', 'uygun'],
  ['elverişli', 'uygun'],
  ['makul', 'uygun'],
  ['umumi', 'genel'],
  ['hususi', 'özel'],
  ['mahalli', 'yerel'],
  ['milli', 'ulusal'],
  ['beynelmilel', 'uluslararası'],
  ['muhtaçtır', 'gerekir'],
  ['ihtiyacı vardır', 'gerekir'],
  // Sık kullanılan isimler (tam eşleşen yalın hâller)
  ['vakit', 'zaman'],
  ['devir', 'dönem'],
  ['çağ', 'dönem'],
  ['asır', 'yüzyıl'],
  ['sene', 'yıl'],
  ['lisan', 'dil'],
  ['kelam', 'söz'],
  ['beyan', 'açıklama'],
  ['izah', 'açıklama'],
  ['malumat', 'bilgi'],
  ['tecrübe', 'deneyim'],
  ['hadise', 'olay'],
  ['vaka', 'olay'],
  ['mesele', 'sorun'],
  ['problem', 'sorun'],
  ['imkân', 'fırsat'],
  ['imkan', 'fırsat'],
  ['olanak', 'fırsat'],
  ['netice', 'sonuç'],
  ['akıbet', 'sonuç'],
  ['gaye', 'amaç'],
  ['hedef', 'amaç'],
  ['maksat', 'amaç'],
  ['sebep', 'neden'],
  ['usul', 'yöntem'],
  ['metot', 'yöntem'],
  ['kaide', 'kural'],
  ['nizam', 'düzen'],
  ['vazife', 'görev'],
  ['mesuliyet', 'sorumluluk'],
  ['iktisat', 'ekonomi'],
  ['muhit', 'çevre'],
  ['mıntıka', 'bölge'],
  ['memleket', 'ülke'],
  ['diyar', 'ülke'],
  ['vatan', 'yurt'],
  ['millet', 'ulus'],
  ['cemiyet', 'toplum'],
  ['şahıs', 'kişi'],
  ['birey', 'kişi'],
  ['fert', 'kişi'],
  ['valide', 'anne'],
  ['peder', 'baba'],
  ['refik', 'arkadaş'],
  ['münasebet', 'ilişki'],
  ['irtibat', 'bağlantı'],
  ['tesir', 'etki'],
  ['katkı', 'yardım'],
  ['destek', 'yardım'],
  ['gayret', 'çaba'],
  ['vaziyet', 'durum'],
  ['şart', 'koşul'],
  ['husus', 'konu'],
  ['mevzu', 'konu'],
  ['tabiat', 'doğa'],
  ['kâinat', 'evren'],
  ['kainat', 'evren'],
  ['ziya', 'ışık'],
  ['sıhhat', 'sağlık'],
  ['keder', 'üzüntü'],
  ['sevinç', 'mutluluk'],
  ['arzu', 'istek'],
  ['temenni', 'dilek'],
  ['ümit', 'umut'],
  ['endişe', 'kaygı'],
  ['öfke', 'kızgınlık'],
  ['hürmet', 'saygı'],
  ['şefkat', 'merhamet'],
  ['hatıra', 'anı'],
  ['rüya', 'düş'],
  ['hakikat', 'gerçek'],
  ['sürat', 'hız'],
  ['ebat', 'boyut'],
  ['kıymet', 'değer'],
  ['fayda', 'yarar'],
  ['ziyan', 'zarar'],
  ['kusur', 'hata'],
  ['yanılgı', 'hata'],
  ['delil', 'kanıt'],
  ['ispat', 'kanıt'],
  ['ihtiyaç', 'gereksinim'],
  ['gereklilik', 'şart'],
  ['öykü', 'hikâye'],
  ['konuk', 'misafir'],
  ['talebeler', 'öğrenciler'],
  ['talebe', 'öğrenci'],
  ['muallim', 'öğretmen'],
  ['müessese', 'kurum'],
  ['vasıta', 'araç'],
  ['müsabaka', 'yarışma'],
  ['tavsiye', 'öneri'],
  ['ikaz', 'uyarı'],
  ['tenkit', 'eleştiri'],
  ['münakaşa', 'tartışma'],
  ['mutabakat', 'anlaşma'],
  ['talep', 'istek'],
  ['müsaade', 'izin'],
  ['tedbir', 'önlem'],
  // Örnek metin ve genel akademik fiil kalıpları
  ['kanıtlamaktadır', 'gösteriyor'],
  ['işaret etmektedir', 'gösteriyor'],
  ['ortaya koymaktadır', 'gösteriyor'],
  ['ifade etmektedir', 'anlatıyor'],
  ['açıklamaktadır', 'açıklıyor'],
  ['gerçekleşmektedir', 'oluyor'],
  ['gerçekleşti', 'oldu'],
  ['gerçekleşecek', 'olacak'],
  ['gerçekleşir', 'olur'],
  ['oluşmaktadır', 'oluşuyor'],
  ['yapılmaktadır', 'yapılıyor'],
  ['edilmektedir', 'ediliyor'],
  ['görülmektedir', 'görülüyor'],
  ['bilinmektedir', 'biliniyor'],
  ['düşünülmektedir', 'düşünülüyor'],
  ['söylenmektedir', 'söyleniyor'],
  ['belirtilmektedir', 'belirtiliyor'],
  ['sağlamaktadır', 'sağlıyor'],
  ['artmaktadır', 'artıyor'],
  ['azalmaktadır', 'azalıyor'],
  ['değişmektedir', 'değişiyor'],
  ['başlamaktadır', 'başlıyor'],
  ['bitmektedir', 'bitiyor'],
  ['devam etmektedir', 'sürüyor'],
  ['kullanılmaktadır', 'kullanılıyor'],
  ['üretilmektedir', 'üretiliyor'],
  ['tüketilmektedir', 'tüketiliyor'],
  ['yer almaktadır', 'vardır'],
  ['ihtiyaç duymaktadır', 'gerekiyor'],
  ['yardımcı olmaktadır', 'yardım ediyor'],
  ['neden olmaktadır', 'yol açıyor'],
  ['yol açmaktadır', 'neden oluyor'],
  ['katkıda bulunmaktadır', 'yardım ediyor'],
  ['dikkat çekmektedir', 'öne çıkıyor'],
  ['önem taşımaktadır', 'önemlidir'],
  ['fark edilmektedir', 'görülüyor'],
  ['elde edilmektedir', 'alınıyor'],
  ['tercih edilmektedir', 'seçiliyor'],
  ['önerilmektedir', 'öneriliyor'],
  ['muhafaza edilmektedir', 'korunuyor'],
  ['temin edilmektedir', 'sağlanıyor'],
  ['ihtiva etmektedir', 'içeriyor'],
  ['barındırmaktadır', 'içeriyor'],
  ['gözlemledik', 'gördük'],
  ['mikroskop yardımıyla', 'mikroskopla'],
  ['karşılık geliyordu', 'denk geliyordu'],
  ['tespit edildi', 'bulundu'],
  ['tespit etmek', 'bulmak'],
  ['muhafaza etmek', 'korumak'],
  ['temin etmek', 'sağlamak'],
  ['faydalanmak', 'yararlanmak'],
  ['istifade etmek', 'yararlanmak'],
  ['müracaat etmek', 'başvurmak'],
  ['izah etmek', 'açıklamak'],
  ['beyan etmek', 'söylemek'],
  ['talep etmek', 'istemek'],
  ['rica etmek', 'istemek'],
  ['arzu etmek', 'istemek'],
  ['müsaade etmek', 'izin vermek'],
  ['ikamet etmek', 'oturmak'],
  ['seyahat etmek', 'yolculuk etmek'],
  ['vefat etmek', 'ölmek'],
  ['tebessüm etmek', 'gülümsemek'],
  ['gayret etmek', 'çalışmak'],
  ['çabalamak', 'uğraşmak'],
  ['dikkate almak', 'önemsemek'],
  ['göz önünde bulundurmak', 'hesaba katmak'],
  // Sık kullanılan çekimli biçimler (ses uyumuna tam uygun, anlamı koruyan güvenli çiftler)
  ['mühimdir', 'önemlidir'],
  ['zaruridir', 'gereklidir'],
  ['faydalıdır', 'yararlıdır'],
  ['kıymetlidir', 'değerlidir'],
  ['kâfidir', 'yeterlidir'],
  ['kafidir', 'yeterlidir'],
  ['meşhurdur', 'ünlüdür'],
  ['muazzamdır', 'çok büyüktür'],
  ['vazifesini', 'görevini'],
  ['vazifesi', 'görevi'],
  ['vazifeler', 'görevler'],
  ['imkânları', 'fırsatları'],
  ['imkanları', 'fırsatları'],
  ['imkânlar', 'fırsatlar'],
  ['imkanlar', 'fırsatlar'],
  ['imkânı', 'fırsatı'],
  ['imkanı', 'fırsatı'],
  ['faydaları', 'yararları'],
  ['faydası', 'yararı'],
  ['sebepleri', 'nedenleri'],
  ['sebepler', 'nedenler'],
  ['sebebi', 'nedeni'],
  ['neticeleri', 'sonuçları'],
  ['neticeler', 'sonuçlar'],
  ['neticesi', 'sonucu'],
  ['hadiseler', 'olaylar'],
  ['meseleler', 'sorunlar'],
  ['gayreti', 'çabası'],
  ['gayretleri', 'çabaları'],
  ['gayretle', 'çabayla'],
  ['hususlar', 'konular'],
  ['hususunda', 'konusunda'],
  ['şartları', 'koşulları'],
  ['şartlar', 'koşullar'],
  ['ihtiyaçlar', 'gereksinimler'],
  ['tedbirler', 'önlemler'],
  ['deliller', 'kanıtlar'],
  ['kusurlar', 'hatalar'],
  ['süratle', 'hızla'],
  ['senelerdir', 'yıllardır'],
  ['seneler', 'yıllar'],
  ['asırlardır', 'yüzyıllardır'],
  ['asırlar', 'yüzyıllar'],
  ['vakitlerde', 'zamanlarda'],
  ['vakitler', 'zamanlar'],
  ['vakitte', 'zamanda'],
  ['talebelerin', 'öğrencilerin'],
  ['muallimler', 'öğretmenler'],
  ['müesseseler', 'kurumlar'],
];

const SYNONYM_LOOKUP_MAP: Record<string, string> = Object.fromEntries(
  LEVEL_2_SYNONYM_PAIRS.map(([src, dst]) => [src.toLocaleLowerCase('tr-TR'), dst])
);

// Çift yönlü tek-kelimelik eş anlamlı tablosu (ör. önemli ↔ mühim, ehemmiyetli)
const BIDIRECTIONAL_SYNONYM_MAP: Map<string, string[]> = (() => {
  const map = new Map<string, Set<string>>();
  const addPair = (a: string, b: string) => {
    const ka = a.toLocaleLowerCase('tr-TR').trim();
    const kb = b.toLocaleLowerCase('tr-TR').trim();
    if (!ka || !kb || ka === kb) return;
    if (!map.has(ka)) map.set(ka, new Set());
    map.get(ka)!.add(kb);
  };
  for (const [src, dst] of LEVEL_2_SYNONYM_PAIRS) {
    addPair(src, dst);
    if (!src.includes(' ') && !dst.includes(' ')) {
      addPair(dst, src);
    }
  }
  const out = new Map<string, string[]>();
  for (const [k, set] of map.entries()) {
    out.set(k, [...set]);
  }
  return out;
})();

/**
 * Verilen kelime için kural motorunun kürasyonlu eş anlamlı karşılıklarını döndürür (çift yönlü).
 */
export function getCuratedSynonyms(word: string): string[] {
  const key = normalizeTurkishWord(word);
  if (!key) return [];
  return BIDIRECTIONAL_SYNONYM_MAP.get(key) ?? [];
}

/**
 * Temel eğitim kavram sözlüğünde (TERM_GLOSSARY) tam eşleşme varsa döndürür.
 */
export function getCuratedGlossaryEntry(
  word: string
): { key: string; meaning: string; example: string } | null {
  const key = normalizeTurkishWord(word);
  if (!key) return null;
  if (TERM_GLOSSARY[key]) {
    return { key, ...TERM_GLOSSARY[key] };
  }
  return null;
}

const LEVEL_2_SYNONYMS: Array<[RegExp, string]> = [
  // Uzun ifadeler önce eşleşsin (ör. "bunun yanı sıra" > "ayrıca")
  ...[...LEVEL_2_SYNONYM_PAIRS]
    .sort((a, b) => b[0].length - a[0].length)
    .map(([src, dst]): [RegExp, string] => [trWordRegex(src), dst]),
  // Koşullu daraltılmış yüklem kuralları: yalnızca cümle sonu yüklem konumunda uygulanır.
  [trWordRegex('sürdürmektedir', String.raw`(?=\s*[.!?…]?$)`), 'devam ediyor'],
  [trWordRegex('bulunmaktadır', String.raw`(?=\s*[.!?…]?$)`), 'vardır'],
  [trWordRegex('bulunur', String.raw`(?=\s*[.!?…]?$)`), 'vardır'],
];

const LEVEL_3_REWRITES: Array<[RegExp, string]> = [
  [trWordRegex('adı verilir'), 'denir'],
  [trWordRegex('olarak adlandırılır'), 'denir'],
  [trWordRegex('söz konusu olan'), 'bu'],
  [trWordRegex('meydana gelmektedir'), 'oluyor'],
  [trWordRegex('meydana geldi'), 'oldu'],
  [trWordRegex('meydana gelir'), 'olur'],
  [trWordRegex('dikkate alındığında'), 'bakıldığında'],
  [trWordRegex('göz önünde bulundurulduğunda'), 'bakıldığında'],
  [trWordRegex('bu bağlamda'), 'bu konuda'],
  [trWordRegex('bu doğrultuda'), 'buna göre'],
  [trWordRegex('bunun sonucunda'), 'sonuçta'],
  [trWordRegex('bir diğer ifadeyle'), 'başka deyişle'],
  [trWordRegex('öte yandan'), 'diğer yandan'],
  [trWordRegex('bu çerçevede'), 'bu alanda'],
  [trWordRegex('her geçen gün'), 'giderek'],
  [trWordRegex('kısa süre içinde'), 'yakında'],
  [trWordRegex('büyük ölçüde'), 'çoğunlukla'],
  [trWordRegex('tam anlamıyla'), 'tamamen'],
  [trWordRegex('büyük önem taşır'), 'çok önemlidir'],
  [trWordRegex('önemli bir yere sahiptir'), 'çok önemlidir'],
  [trWordRegex('rol oynamaktadır'), 'etkilidir'],
  [trWordRegex('rol oynar'), 'etkilidir'],
  [trWordRegex('kullanmak suretiyle'), 'ile'],
  [trWordRegex('kullanılarak'), 'ile'],
  [trWordRegex('yardımıyla'), 'ile'],
  [trWordRegex('aracılığıyla'), 'ile'],
  [trWordRegex('vasıtasıyla'), 'ile'],
  [trWordRegex('maksadıyla'), 'için'],
  [trWordRegex('amacıyla'), 'için'],
  [trWordRegex('inşa ettirdi'), 'yaptırdı'],
  [trWordRegex('sunuluyordu'), 'veriliyordu'],
  [trWordRegex('kaleme alan kişinin'), 'yazan kişinin'],
  [trWordRegex('yalnızca'), 'sadece'],
];

function preserveCaseReplace(matched: string, replacement: string): string {
  if (!matched || !replacement) return replacement;
  const first = matched[0];
  if (first === first.toLocaleUpperCase('tr-TR') && first !== first.toLocaleLowerCase('tr-TR')) {
    return replacement[0].toLocaleUpperCase('tr-TR') + replacement.slice(1);
  }
  return replacement;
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

/**
 * Uzun Türkçe cümleyi bağlaçlardan veya virgülden en fazla 12 kelimelik kısa cümlelere böler.
 * Kelime sınırından sert bölme yapmak zorunda kalırsa hardSplit=true döner.
 */
function splitLongSentence(
  sentence: string,
  maxWords = 12
): { text: string; hardSplit: boolean } {
  const clean = sentence.trim();
  if (countWords(clean) <= maxWords) {
    return { text: ensureCapitalAndPeriod(clean), hardSplit: false };
  }

  let hardSplit = false;
  const segments = clean
    .split(/(?:;\s*|\s*:\s*|\s+(?:ancak|fakat|ama|çünkü|böylece|ayrıca|üstelik|yani|ne var ki|buna rağmen)\s+)/iu)
    .map((s) => s.trim())
    .filter(Boolean);

  const pieces: string[] = [];
  for (const seg of segments) {
    if (countWords(seg) <= maxWords) {
      pieces.push(seg);
      continue;
    }

    const commaParts = seg.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
    let current = '';
    for (const part of commaParts) {
      const candidate = current ? `${current}, ${part}` : part;
      if (countWords(candidate) <= maxWords) {
        current = candidate;
      } else {
        if (current) pieces.push(current);
        if (countWords(part) > maxWords) {
          hardSplit = true;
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

  return {
    text: pieces.map((p) => ensureCapitalAndPeriod(p)).filter(Boolean).join(' '),
    hardSplit,
  };
}

/**
 * Orijinal cümleden korunması gereken sayı ve cümle içi özel isim adaylarını çıkarır.
 */
export function extractProtectedEntities(original: string): string[] {
  const entities = new Set<string>();

  // Sayılar (tam sayı veya ondalık/binlik noktalı-virgüllü)
  const numbers = original.match(/\d+([.,]\d+)?/g) ?? [];
  for (const num of numbers) {
    entities.add(num);
  }

  // Büyük harfle başlayan özel isim adayları (cümle başı hariç)
  const tokens = original.trim().split(/\s+/);
  for (let i = 1; i < tokens.length; i++) {
    const cleaned = tokens[i]
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      .split(/['’]/)[0];
    if (
      cleaned.length >= 2 &&
      /^[A-ZÇĞİÖŞÜ]/.test(cleaned) &&
      // Önceki token cümle bitirmediyse
      !/[.!?…]["”’)]?$/.test(tokens[i - 1])
    ) {
      entities.add(cleaned);
    }
  }

  return [...entities];
}

function applyRulesToText(
  sentence: string,
  level: SimplifyLevel
): { text: string; hardSplit: boolean } {
  let out = sentence.trim();

  // Seviye 1: Bağlaç sadeleştirme + cümle bölme (tüm seviyelerde 12 kelime üst sınırı)
  out = out.replace(trWordRegex('ve aynı zamanda'), 've');
  out = out.replace(trWordRegex('her ne kadar'), '');
  out = out.replace(trWordRegex('dolayısıyla'), 'bu yüzden');
  out = out.replace(trWordRegex('ancak'), 'ama');
  out = out.replace(trWordRegex('fakat'), 'ama');

  if (level >= 2) {
    for (const [pattern, replacement] of LEVEL_2_SYNONYMS) {
      out = out.replace(pattern, (m) => preserveCaseReplace(m, replacement));
    }
  }

  if (level >= 3) {
    for (const [pattern, replacement] of LEVEL_3_REWRITES) {
      out = out.replace(pattern, (m) => preserveCaseReplace(m, replacement));
    }
  }

  out = out.replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  return splitLongSentence(out, 12);
}

/**
 * Türkçe güvenli kelime eşleştirmesiyle metinde geçen teknik/kavramsal terimleri sözlüğe çıkarır.
 */
export function extractGlossaryFromText(text: string): GlossaryItem[] {
  const lower = text.toLocaleLowerCase('tr-TR');
  const found: GlossaryItem[] = [];
  const seen = new Set<string>();

  for (const [term, info] of Object.entries(TERM_GLOSSARY)) {
    if (term === 'kısa' || term === 'disleksi') continue;
    if (termExistsInText(term, lower) && !seen.has(term)) {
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
 * Kalite modu ikinci geçiş doğrulaması:
 * Orijinaldeki tüm korunacak sayı/özel isimler çıktıda yoksa orijinal cümleyi geri koyar.
 * Asla parantez içi meta-talimat veya not sızdırmaz.
 */
export function enforceEntityPreservation(
  original: string,
  candidate: string
): { text: string; reverted: boolean } {
  const entities = extractProtectedEntities(original);
  for (const entity of entities) {
    if (!candidate.includes(entity)) {
      return { text: original, reverted: true };
    }
  }
  return { text: candidate, reverted: false };
}

/**
 * Kural motoru ile metni cümle cümle sadeleştirir ve akış (callback) desteği sunar.
 */
export async function simplifyWithRuleEngine(
  text: string,
  level: SimplifyLevel,
  qualityMode: boolean,
  onProgress?: (current: number, total: number, partial: SimplifiedItem[]) => void,
  signal?: AbortSignal,
  stepDelayMs?: number
): Promise<SimplificationResult> {
  const sentences = splitIntoSentences(text);
  const items: SimplifiedItem[] = [];
  let revertedCount = 0;
  let hardSplitCount = 0;

  for (let i = 0; i < sentences.length; i++) {
    if (signal?.aborted) {
      throw new DOMException('İşlem durduruldu', 'AbortError');
    }

    const original = sentences[i];
    const ruleOut = applyRulesToText(original, level);
    let simplified = ruleOut.text;

    if (ruleOut.hardSplit) {
      hardSplitCount += 1;
    }

    // Kalite modu ikinci geçiş: olgu/sayı/özel isim kaybı varsa orijinal cümleyi koru
    if (qualityMode) {
      const checked = enforceEntityPreservation(original, simplified);
      simplified = checked.text;
      if (checked.reverted) {
        revertedCount += 1;
      }
    }

    items.push({ original, simplified });
    if (onProgress) {
      onProgress(i + 1, sentences.length, [...items]);
    }

    const delay = stepDelayMs !== undefined ? stepDelayMs : sentences.length > 25 ? 16 : 55;
    if (delay > 0) {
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
  }

  const warnings: string[] = [
    'Bu çıktı yerel LLM bağlı olmadığı için kural tabanlı önizleme motoruyla üretildi.',
  ];
  if (revertedCount > 0) {
    warnings.push(`Olgu kaybı riski nedeniyle ${revertedCount} cümlede orijinal metin korundu.`);
  }
  if (hardSplitCount > 0) {
    warnings.push(`${hardSplitCount} cümle kural motorunda tam sadeleştirilemedi.`);
  }

  return {
    items,
    glossary: extractGlossaryFromText(text),
    level,
    engine: 'rule-fallback',
    engineLabel: 'Kural motoru (önizleme)',
    warnings,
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

  const indices = new Set<number>([0]);
  if (sentences.length >= 3) indices.add(Math.floor(sentences.length * 0.3));
  if (sentences.length >= 5) indices.add(Math.floor(sentences.length * 0.62));
  if (sentences.length >= 2) indices.add(sentences.length - 1);

  const chosen = [...indices]
    .sort((a, b) => a - b)
    .slice(0, 5)
    .map((idx) => {
      const simplified = applyRulesToText(sentences[idx], 2).text;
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

  const cleanWord = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

  if (matchedKey) {
    const entry = TERM_GLOSSARY[matchedKey];
    return {
      word: cleanWord,
      sentence,
      meaning: entry.meaning,
      example: entry.example,
      engine: 'rule-fallback',
    };
  }

  const synonymHit = SYNONYM_LOOKUP_MAP[base];
  if (synonymHit) {
    const shortSentence = sentence.trim().slice(0, 140);
    return {
      word: cleanWord,
      sentence,
      meaning: `"${cleanWord}" kelimesi günlük dilde daha sade olarak "${synonymHit}" anlamına gelir.`,
      example: shortSentence
        ? `Metindeki kullanım: ${shortSentence}`
        : `"${cleanWord}" yerine "${synonymHit}" diyebiliriz.`,
      synonyms: getCuratedSynonyms(base),
      sourceLabel: 'Eş Anlamlı Sözlüğü',
      engine: 'rule-fallback',
    };
  }

  const shortSentence = sentence.trim().slice(0, 140);
  return {
    word: cleanWord,
    sentence,
    meaning: `"${cleanWord}" çevrimdışı Türkçe sözlükte bulunamadı. Kelimenin yazımını kontrol edebilir veya kök hâlini aratabilirsin.`,
    example: shortSentence
      ? `Metindeki kullanım: ${shortSentence}`
      : '',
    sourceLabel: 'Çevrimdışı Sözlük',
    engine: 'rule-fallback',
  };
}

