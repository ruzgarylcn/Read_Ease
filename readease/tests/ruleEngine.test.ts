import assert from 'node:assert/strict';
import {
  enforceEntityPreservation,
  escapeRegex,
  extractGlossaryFromText,
  simplifyWithRuleEngine,
  termExistsInText,
} from '../../src/lib/ruleEngine.ts';
import { parseSseStream, SseEvent } from '../../src/lib/api.ts';

async function runTests() {
  // === A1: Sözlük Unicode eşleştirme ===
  const g1 = extractGlossaryFromText('Fotosentez sayesinde bitkiler büyür.');
  assert.ok(g1.some((x) => x.term === 'Fotosentez'), 'Fotosentez eşleşmeli');

  const g2 = extractGlossaryFromText('Kervansarayın kapısı taştandı.');
  assert.ok(g2.some((x) => x.term === 'Kervansaray'), 'Türkçe ekli kervansaray eşleşmeli');

  const g3 = extractGlossaryFromText('Güzergâhı tüccarlar belirlerdi.');
  assert.ok(g3.some((x) => x.term === 'Güzergâh'), 'Güzergâh eşleşmeli');
  assert.ok(g3.some((x) => x.term === 'Tüccar'), 'Tüccar eşleşmeli');

  const g4 = extractGlossaryFromText('Bugün hava çok güzel ve parkta yürüdük.');
  assert.ok(!g4.some((x) => x.term === 'Fotosentez'), 'Geçmeyen terim eklenmemeli');

  // Önek/alt-string yanlış eşleşme testi
  assert.equal(termExistsInText('klorofil', 'klor maddesi'), false);
  assert.equal(termExistsInText('klorofil', 'klorofilik yapı'), true);

  // === D1: Unicode regex ters-bölü ve kaçış onarım vektörleri ===
  assert.equal(termExistsInText('fotosentez', 'antifotosentez'), false, 'Önek yanlış eşleşmemeli');
  assert.equal(termExistsInText('fotosentez', 'fotosentezin hızı'), true, 'Kök+ek eşleşmeli');
  assert.equal(termExistsInText('tüccar', 'tüccarlar geldi'), true, 'tüccarlar eşleşmeli');
  assert.equal(escapeRegex('a.b'), 'a\\.b', 'Nokta karakteri kaçışlanmalı');
  assert.equal(escapeRegex('M.Ö.'), 'M\\.Ö\\.', 'Türkçe kısaltma noktaları kaçışlanmalı');
  assert.equal(escapeRegex('a(b)+'), 'a\\(b\\)\\+', 'Parantez/artı kaçışlanmalı');
  assert.equal(termExistsInText('m.ö.', 'm.ö. 700 yılında'), true);
  assert.equal(termExistsInText('m.ö.', 'xm.ö. 700'), false);

  const d1Cesit = await simplifyWithRuleEngine('Çeşitlilik önemlidir.', 2, false, undefined, undefined, 0);
  assert.ok(
    d1Cesit.items[0].simplified.includes('Çeşitlilik'),
    '"Çeşitlilik" korunmalı ("farklılık" olmamalı)'
  );
  assert.ok(
    !d1Cesit.items[0].simplified.toLocaleLowerCase('tr-TR').includes('farklılık'),
    '"farklılık" üretilmemeli'
  );

  const d1BulunurSpace = await simplifyWithRuleEngine(
    'Burada su bulunur .',
    2,
    false,
    undefined,
    undefined,
    0
  );
  assert.ok(
    d1BulunurSpace.items[0].simplified.includes('vardır'),
    '"Burada su bulunur ." → "vardır" uygulanmalı'
  );

  const d1Bulunurss = await simplifyWithRuleEngine(
    'Metinde bulunurss ifadesi geçti.',
    2,
    false,
    undefined,
    undefined,
    0
  );
  assert.ok(
    d1Bulunurss.items[0].simplified.includes('bulunurss'),
    '"bulunurss" kelimesinde bulunur→vardır uygulanmamalı'
  );
  assert.ok(
    !d1Bulunurss.items[0].simplified.includes('vardırss'),
    '"vardırss" üretilmemeli'
  );

  const g5 = extractGlossaryFromText(
    'Fotosentez, klorofil, stoma, karbondioksit, oksijen, glikoz, kervansaray, güzergâh, tüccar, medrese, anlatıcı, monolog.'
  );
  assert.ok(g5.length <= 8, 'Glossary en fazla 8 terim olmalı');
  assert.equal(new Set(g5.map((x) => x.term)).size, g5.length, 'Glossary tekrarsız olmalı');

  // === A2: Kalite modu çıktı saflığı ===
  const res1229 = await simplifyWithRuleEngine(
    'Sultanhanı Kervansarayı 1229 yılında tamamlandı.',
    3,
    true,
    undefined,
    undefined,
    0
  );
  const out1229 = res1229.items[0].simplified;
  assert.ok(out1229.includes('1229'), '1229 korunmalı');
  assert.ok(!out1229.includes('bilgisini koru'), 'Meta-talimat sızmamalı');

  const reverted = enforceEntityPreservation(
    'Sultanhanı Kervansarayı 1229 yılında tamamlandı.',
    'Bu yapı tamamlandı.'
  );
  assert.equal(reverted.reverted, true);
  assert.equal(reverted.text, 'Sultanhanı Kervansarayı 1229 yılında tamamlandı.');

  const noNumber = enforceEntityPreservation('Güneş ışığı çok önemlidir.', 'Güneş ışığı önemlidir.');
  assert.equal(noNumber.reverted, false);

  // === A3: Anlam kaydıran eş anlamlı kuralları ===
  const risky1 = await simplifyWithRuleEngine('Zamanla ticaret yolları değişti.', 3, false, undefined, undefined, 0);
  assert.ok(risky1.items[0].simplified.toLocaleLowerCase('tr-TR').includes('zamanla'), '"zamanla" korunmalı');

  const risky2 = await simplifyWithRuleEngine('Bu yöntem doğrudan sonucu etkiler.', 3, false, undefined, undefined, 0);
  assert.ok(risky2.items[0].simplified.toLocaleLowerCase('tr-TR').includes('doğrudan'), '"doğrudan" korunmalı');

  const risky3 = await simplifyWithRuleEngine('Okuyucu metni gerçekten anlamalıdır.', 3, false, undefined, undefined, 0);
  assert.ok(risky3.items[0].simplified.toLocaleLowerCase('tr-TR').includes('gerçekten'), '"gerçekten" korunmalı');

  const risky4 = await simplifyWithRuleEngine('Kışın dondurucu soğuğundan koruyan salonlar vardı.', 3, false, undefined, undefined, 0);
  assert.ok(
    risky4.items[0].simplified.toLocaleLowerCase('tr-TR').includes('dondurucu soğuğundan'),
    '"dondurucu soğuğundan" korunmalı'
  );

  const risky5 = await simplifyWithRuleEngine('Sürdürmektedir bu zorlu yolculuğunu uzun yıllar.', 3, false, undefined, undefined, 0);
  assert.ok(
    risky5.items[0].simplified.toLocaleLowerCase('tr-TR').includes('sürdürmektedir'),
    'Cümle başındaki yüklem yanlış çevrilmemeli'
  );

  // === B1: SSE parse testi (yarım chunk tamponlama) ===
  const encoder = new TextEncoder();
  const sseChunks = [
    'data: {"type":"chunk_start","index":0,"to',
    'tal":2}\n\ndata: {"type":"items","items":[{"original":"A.","simplified":"B."}]}\n\n',
    'data: {"type":"done","warnings":[],"model_name":"qwen-test"}\n\n',
  ];
  const mockStream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of sseChunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
  const events: SseEvent[] = [];
  await parseSseStream(mockStream, (e) => events.push(e));
  assert.deepEqual(
    events.map((e) => e.type),
    ['chunk_start', 'items', 'done']
  );

  // === T2: Anlam-bozan eş anlamlı çiftleri temizlendi ===
  const t2 = async (src: string, keep: string, ban: string) => {
    const r = await simplifyWithRuleEngine(src, 3, false, undefined, undefined, 0);
    const out = r.items.map((i) => i.simplified).join(' ').toLocaleLowerCase('tr-TR');
    assert.ok(out.includes(keep), `"${keep}" korunmalı: ${src}`);
    assert.ok(!out.includes(ban), `"${ban}" üretilmemeli: ${src}`);
  };
  await t2('Bu basit bir sorudur.', 'basit', 'kolay');
  await t2('Ağır bir yük taşıyordu.', 'ağır', 'yavaş');
  await t2('Eski bir evde oturdu.', 'eski', 'geçmiş');
  await t2('Sakin bir deniz vardı.', 'sakin', 'sessiz');
  await t2('Gerçekçi bir plan yaptı.', 'gerçekçi', 'mantıklı');
  await t2('Kısmi bir iyileşme oldu.', 'kısmi', 'yarım');
  await t2('Bu engel aşılabilir.', 'engel', 'zorluk');
  await t2('Mektup geleneği yavaşlamayı hatırlatır.', 'mektup', 'yazılı mesaj');
  await t2('Ödül töreni yarın yapılacak.', 'ödül', 'armağan');
  await t2('Yağmur nedeniyle yol kapandı.', 'nedeniyle', 'yüzünden');
  await t2('Temel bir kural vardır.', 'temel', 'ana');
  await t2('Küresel bir sorun var.', 'küresel', 'dünya çapında');

  // === T3: Dürüstlük ve hardSplit uyarıları ===
  const hs = await simplifyWithRuleEngine(
    'Sabah erkenden yola çıkan yolcular akşamüstü küçük bir kasabanın taş hanına ulaştılar sonunda.',
    1,
    false,
    undefined,
    undefined,
    0
  );
  const hsWarnings = hs.warnings ?? [];
  assert.ok(hsWarnings.some((w) => w.includes('kural tabanlı önizleme')), 'Temel uyarı dönmeli');
  assert.ok(hsWarnings.some((w) => w.includes('tam sadeleştirilemedi')), 'hardSplit uyarısı dönmeli');

  console.log('Başarılı: ruleEngine (A1/A2/A3/D1/T2/T3) ve SSE parse testlerinin tamamı geçti.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
