import assert from 'node:assert/strict';
import {
  enforceEntityPreservation,
  escapeRegex,
  extractGlossaryFromText,
  generateQuizWithRuleEngine,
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

  // === A5: Dinamik quiz desen ve çeldirici kalitesi (20 üretim) ===
  const customText =
    'Bahçedeki elma ağaçları ilkbaharda pembe çiçekler açar. Arılar çiçeklerin etrafında dolaşarak polenleri taşır. Yaz aylarında dallarda olgunlaşan kırmızı elmalar toplanır. Çocuklar taze meyveleri yıkayıp afiyetle yerler. Sonbaharda yapraklar sararıp toprağa yumuşakça dökülür.';

  const firstAnswerIndices = new Set<number>();
  for (let run = 0; run < 20; run++) {
    const qz = generateQuizWithRuleEngine(customText, 'custom-test');
    assert.equal(qz.questionKind, 'fill-in-blank');
    assert.equal(qz.questions.length, 5);
    firstAnswerIndices.add(qz.questions[0].answer_index);

    for (const q of qz.questions) {
      assert.equal(q.options.length, 4);
      const uniqueOpts = new Set(q.options.map((o) => o.toLocaleLowerCase('tr-TR')));
      assert.equal(uniqueOpts.size, 4, '4 şık benzersiz olmalı');

      const blankMatch = q.q.match(/"(.+)"$/);
      if (blankMatch) {
        const blankedSentenceLower = blankMatch[1].toLocaleLowerCase('tr-TR');
        const sentenceWords = new Set(
          blankedSentenceLower
            .split(/\s+/)
            .map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
            .filter(Boolean)
        );
        q.options.forEach((opt, idx) => {
          if (idx === q.answer_index) return;
          assert.ok(
            !sentenceWords.has(opt.toLocaleLowerCase('tr-TR')),
            `Çeldirici "${opt}" boşluklu cümlede geçmemeli`
          );
        });
      }
    }
  }
  assert.ok(firstAnswerIndices.size >= 2, 'Doğru şık indeksi sabit kalmamalı');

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

  console.log('Başarılı: ruleEngine (A1/A2/A3/A5/D1/T2/T3) ve SSE parse testlerinin tamamı geçti.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
