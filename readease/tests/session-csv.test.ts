import assert from 'node:assert/strict';
import { buildAnonymousCsv, csvEscape } from '../../src/store.ts';
import type { ReadingSession } from '../../src/lib/types.ts';

function makeSession(overrides: Partial<ReadingSession> = {}): ReadingSession {
  return {
    ogrenci_kodu: 'OGR-01',
    oturum_id: 'OTR-1001',
    tarih: '2026-01-15T09:30:00Z',
    metin_id: 'sample-fen-fotosentez',
    metin_baslik: 'Fotosentez Nasıl Gerçekleşir?',
    mod: 'sade',
    seviye: 2,
    sure_sn: 75,
    kelime: 150,
    wpm: 120,
    quiz_dogru: null,
    quiz_toplam: null,
    memnuniyet: null,
    olcum_tamam: 1,
    ...overrides,
  };
}

// 1) quiz_dogru: null, quiz_toplam: null → iki boş hücre, 13 kolon korunmalı
const csvNull = buildAnonymousCsv([makeSession()]);
const nullLines = csvNull.split('\n');
assert.equal(nullLines.length, 2, 'Başlık ve 1 satır üretilmeli');
const headerCols = nullLines[0].split(',');
assert.equal(headerCols.length, 13, 'CSV tam olarak 13 kolon içermeli');
assert.equal(headerCols[9], 'quiz_dogru');
assert.equal(headerCols[10], 'quiz_toplam');
assert.equal(headerCols[11], 'memnuniyet');
assert.equal(headerCols[12], 'olcum_tamam');
const nullCols = nullLines[1].split(',');
assert.equal(nullCols.length, 13, 'Null satırı da 13 kolon olmalı');
assert.equal(nullCols[9], '', 'quiz_dogru null → boş hücre olmalı');
assert.equal(nullCols[10], '', 'quiz_toplam null → boş hücre olmalı');
assert.equal(nullCols[11], '', 'memnuniyet null → boş hücre olmalı');
assert.equal(nullCols[12], '1');
assert.ok(nullLines[1].includes(',,,,1'), 'Üç ardışık null alanı boş hücre üretmeli');

// 2) Dolu quiz_dogru / quiz_toplam → doğru sırada ,3,5,
const csvFilled = buildAnonymousCsv([
  makeSession({ quiz_dogru: 3, quiz_toplam: 5, memnuniyet: 4 }),
]);
const filledLine = csvFilled.split('\n')[1];
assert.ok(filledLine.includes(',3,5,4,1'), 'Dolu anlama testi ve memnuniyet doğru sırada yazılmalı');

// 3) csvEscape: virgül ve çift tırnak kaçışı
assert.equal(csvEscape('OGR,01'), '"OGR,01"', 'Virgül içeren değer tırnak içine alınmalı');
assert.equal(csvEscape('Metin "A"'), '"Metin ""A"""', 'Çift tırnak ikiye katlanmalı');
assert.equal(csvEscape('normal'), 'normal', 'Özel karaktersiz değer değişmemeli');

const csvEscaped = buildAnonymousCsv([
  makeSession({ ogrenci_kodu: 'OGR,"A"', metin_id: 'fen,1' }),
]);
const escapedLine = csvEscaped.split('\n')[1];
assert.ok(escapedLine.startsWith('"OGR,""A""",'), 'ogrenci_kodu CSV kaçışıyla başlamalı');
assert.ok(escapedLine.includes(',"fen,1",'), 'metin_id CSV kaçışıyla yazılmalı');

console.log('Başarılı: session-csv (nullable 13 kolon + csvEscape) testlerinin tamamı geçti.');
