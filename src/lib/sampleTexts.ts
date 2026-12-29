import { LibraryText } from './types';
import { countWords } from './textUtils';

const FEN_CONTENT = `Güneş doğduğunda bahçedeki yeşil yapraklar sessizce büyük bir çalışmaya başlar. Bitkiler insanlar ve hayvanlar gibi markete gidip yiyecek alamazlar, ancak kendi besinlerini üretme yeteneğine sahiptirler. Bu şaşırtıcı ve yaşam için vazgeçilmez sürece fotosentez adı verilir. Fotosentez kelimesi, ışığı kullanarak bir şeyler üretmek anlamına gelir ve dünyamızdaki neredeyse tüm canlıların yaşamını doğrudan etkiler.

Bir bitkinin kendi besinini yapabilmesi için üç temel malzemeye ihtiyacı vardır: güneş ışığı, su ve havadaki karbondioksit gazı. Kökler toprağın derinliklerinden su ve gerekli mineralleri emerek ince borular yardımıyla gövdeden yapraklara kadar taşır. Yaprakların alt yüzeyinde ise yalnızca mikroskop yardımıyla görülebilen stoma adı verilen minik gözenekler bulunur. Bitkiler bu gözenekleri açıp kapatarak havadan karbondioksit gazını içine çeker.

Yaprakların yeşil rengini veren klorofil maddesi, güneş ışığını adeta minik bir güneş paneli gibi yakalar. Klorofil sayesinde güneş enerjisi kullanılarak su ve karbondioksit bir araya getirilir. Bu kimyasal buluşmanın sonucunda bitkinin büyümek için kullandığı glikoz adlı şekerli bir besin üretilir. İşin en güzel tarafı ise bitkilerin bu işlem sırasında dışarıya oksijen gazı vermesidir.

Öğretmenimiz sınıfta yaptığı küçük deneyde bir bitkiyi karanlık dolaba, diğerini ise güneşli pencere önüne koymuştu. Bir hafta sonra pencere önündeki bitkinin canlı ve yeşil kaldığını, karanlıktaki bitkinin ise sararmaya başladığını hep birlikte gözlemledik. Bu basit gözlem, ışığın fotosentez için ne kadar kritik olduğunu açıkça kanıtlamaktadır. Ayrıca evimizdeki bir saksı çiçeğine düzenli su vermediğimizde yapraklarının solmasının nedeni de yine bu üretimin durmasıdır.

Ormanlar, parklar ve denizlerdeki minik yosunlar her gün milyonlarca canlı için temiz oksijen üretir. Bu nedenle tek bir ağacı korumak bile yaşadığımız mahallenin havasını temiz tutmaya yardımcı olur. Kısacası güneş ışığı, bir damla su ve yeşil bir yaprak bir araya geldiğinde gezegenimizin en büyük mutfağı çalışmaya başlar. Sonbaharda yaprakların sararması ise klorofil üretiminin azaldığını ve bitkinin kış uykusuna sessizce hazırlandığını gösterir.`;

const TARIH_CONTENT = `On üçüncü yüzyılda Anadolu toprakları, doğudan gelen ticaret mallarını batıdaki limanlara ulaştıran geniş ve hareketli bir yol ağının kalbinde yer alıyordu. İpek Yolu olarak bilinen bu tarihi güzergâh boyunca yalnızca ipek ve baharat değil, aynı zamanda kitaplar, bilimsel araçlar ve farklı kültürlere ait hikâyeler de taşınıyordu. Ancak develerle ve atlarla yapılan uzun yolculuklar soğuk kış gecelerinde ve ıssız bozkırlarda büyük tehlikeler barındırıyordu. Tüccarların güvenle konaklamasını sağlamak isteyen Anadolu Selçuklu Devleti, yolların üzerine düzenli aralıklarla kervansaray adı verilen görkemli taş yapılar inşa ettirdi.

Kervansarayların arasındaki mesafe genellikle otuz ile kırk kilometre arasında planlanırdı. Bu uzaklık, yüklü bir kervanın gün doğumu ile gün batımı arasında güvenle yürüyebileceği ortalama günlük yolculuk süresine karşılık geliyordu. Yorgun yolcular gün batmadan önce yüksek duvarlı ve sağlam kapılı bir kervansaraya ulaştığında yalnızca dinlenmek için bir oda değil, aynı zamanda sıcak yemek, temiz su ve sağlık hizmeti de bulabiliyordu. Üstelik bu hizmetlerin büyük bölümü üç gün boyunca hiçbir ücret alınmadan sunuluyordu; bu durum yolcuların din, dil veya köken ayrımı yapılmaksızın korunmasını amaçlayan köklü bir misafirperverlik anlayışının göstergesiydi.

Bugün hâlâ ayakta duran en ünlü örneklerden biri, Aksaray ile Konya arasındaki yol üzerinde yer alan Sultanhanı Kervansarayıdır. Sultan Alaeddin Keykubat döneminde 1229 yılında tamamlanan bu yapı, geometrik taş işçiliğiyle süslenmiş anıtsal giriş kapısıyla ziyaretçilerin dikkatini hemen çeker. Yapının açık avlusunda yaz mevsiminde serinlemek için kullanılan bölümler, arka kısımdaki kapalı ve kalın duvarlı bölümde ise kışın dondurucu soğuğundan koruyan geniş salonlar bulunurdu. Ayrıca avlunun tam ortasında yer alan küçük taş mescit, demirci atölyeleri ve hayvanların bağlandığı ahırlar kervansarayların kendi kendine yeten küçük birer kasaba gibi çalıştığını ortaya koymaktadır.

Ticaretin canlanması sayesinde Anadolu'daki şehirler kısa sürede zenginleşti, yeni medreseler, hastaneler ve köprüler yapıldı. Farklı coğrafyalardan gelen ustalar ve bilginler aynı sofrada buluşarak birbirlerinin tekniklerini öğrendiler. Ne var ki sonraki yüzyıllarda deniz ticaret yollarının önem kazanmasıyla kara kervanları eski yoğunluğunu yavaş yavaş kaybetti. Buna rağmen bozkırın ortasında sessizce yükselen kervansaraylar, geçmişte insanların güvene, dayanışmaya ve bilgi paylaşımına verdiği değeri anlatan eşsiz tarihî tanıklar olarak varlığını sürdürmektedir. Günümüzde bu yapıları ziyaret eden öğrenciler, eski taş duvarlara bakarak yüzyıllar önceki bir yolculuğun sesini ve düzenini hayal edebilirler. Tarih yalnızca savaşlardan değil, insanların yolları güvenli kılmak için kurduğu ortak emek ve paylaşım ağlarından da oluşur. Kervansaraylar, uzak şehirler arasında yalnızca malları değil, saygı ve dostluk kültürünü de taşımıştır.`;

const EDEBIYAT_CONTENT = `İnsan hafızası, geçen zamanı bir saat kadranının soğuk ve ölçülü vuruşlarıyla değil, zihninde bıraktığı duygusal izlerle saklar. Çoğu zaman büyük bir tarih kitabının sayfaları arasında kaybolan dönemlerin ruhu, aslında çekmecelerin dibinde unutulmuş sararmış bir mektubun satırlarında yeniden nefes alır. Mektup türü, edebiyatımızda yalnızca uzaktaki bir dosta haber ulaştırmanın pratik bir aracı olarak değil, bireyin kendi iç dünyasıyla yüzleştiği samimi bir düşünme alanı olarak da önemli bir yere sahiptir. Günümüzde anlık iletilerin hızı karşısında ağır ve sabırlı bir eylem gibi görünse de kâğıda dökülen her cümle, yazıldığı anın sessizliğini ve bekleyiş duygusunu üzerinde taşır.

Bir yazar kurmaca bir mektup oluşturduğunda anlatıcı doğrudan okuyucunun karşısına geçiyormuş gibi bir yakınlık duygusu yaratır. Bu anlatım biçiminde karakterin iç monologları, tereddütleri ve gizlediği korkular sıradan bir olay örgüsünden çok daha derinlikli biçimde açığa çıkar. Özellikle romancılar tarafından sıkça başvurulan bu yöntemde olaylar tek bir nesnel bakış açısıyla değil, mektubu kaleme alan kişinin sınırlı ve duygusal penceresinden aktarılır. Okuyucu ise satır aralarındaki boşlukları doldururken metnin pasif bir dinleyicisi olmaktan çıkarak anlamın inşasına aktif biçimde katılır. Böylece aynı olay farklı mektuplarda bambaşka renklerle, bazen çelişkili hatıralarla yeniden kurulur.

Edebi metinlerde kullanılan üslup ve metaforlar, mektubun yalnızca ne anlattığını değil, nasıl hissettirdiğini de belirler. Bir yazar yalnızlığı "kış ortasında açık kalmış bir pencereye" benzettiğinde, soyut bir duygu birdenbire okuyucunun zihninde somut ve dokunulabilir bir imgeye dönüşür. Ne var ki ağır mecazlarla örülü ve uzun yan cümlelerden oluşan ifadeler, ilk okuyuşta her okuyucuya aynı kolaylıkla açılmayabilir. İşte bu noktada dikkatli bir okuma stratejisi devreye girer: uzun bir cümleyi kendi zihnimizde daha küçük parçalara ayırmak, bilinmeyen bir kavramın bağlam içindeki görevini sormak ve yazarın asıl sorusunu tespit etmek metinden alınan zevki azaltmaz, aksine derinleştirir.

Zamanın hızla aktığı bir çağda mektup geleneğini yeniden düşünmek, aslında yavaşlamayı ve dikkatle dinlemeyi hatırlamak demektir. Çünkü bir mektup yanıt beklerken sabretmeyi, tek bir kelimeyi seçmeden önce durup düşünmeyi ve karşımızdaki insanın dünyasına gerçekten yer açmayı öğretir. Eski bir defterin ya da mektup zarfının kapağını araladığımızda yalnızca geçmişte yaşamış birinin sesini değil, kendi duygularımıza benzeyen tanıdık bir yankıyı da duyarız. Edebiyatın kalıcı gücü de tam olarak bu sessiz buluşmada, yani yüzyıllar ve mesafeler arasında kurulan o görünmez köprüde gizlidir. Bugün bir arkadaşımıza birkaç özenli satır yazıp el yazısıyla teslim ettiğimizde, dijital dünyanın aceleci akışına küçük ama anlamlı bir nefes alanı açmış oluruz. Belki de bu yüzden en sade cümleler bile içtenlikle yazıldığında hafızada yıllarca canlı kalır. Her yeni okuyucu aynı satırlarda kendi hatırasından bir parça bularak metni yeniden ve yeniden üretir.`;

export const SAMPLE_TEXTS: LibraryText[] = [
  {
    id: 'sample-fen-fotosentez',
    title: 'Bitkilerin Gizli Mutfağı: Fotosentez',
    gradeLabel: 'İlkokul · 4. Sınıf',
    subject: 'Fen Bilimleri',
    content: FEN_CONTENT,
    wordCount: countWords(FEN_CONTENT),
    source: 'ornek',
    createdAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'sample-tarih-kervansaray',
    title: 'Anadolu Kervansarayları ve İpek Yolu',
    gradeLabel: 'Ortaokul · 7. Sınıf',
    subject: 'Sosyal Bilgiler / Tarih',
    content: TARIH_CONTENT,
    wordCount: countWords(TARIH_CONTENT),
    source: 'ornek',
    createdAt: '2026-01-11T09:00:00.000Z',
  },
  {
    id: 'sample-edebiyat-mektup',
    title: 'Zaman, Hafıza ve Mektup Geleneği',
    gradeLabel: 'Lise · 10. Sınıf',
    subject: 'Türk Dili ve Edebiyatı',
    content: EDEBIYAT_CONTENT,
    wordCount: countWords(EDEBIYAT_CONTENT),
    source: 'ornek',
    createdAt: '2026-01-12T09:00:00.000Z',
  },
];
