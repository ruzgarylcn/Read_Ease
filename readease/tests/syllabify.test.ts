import assert from 'node:assert/strict';
import { SYLLABIFY_TEST_VECTORS, syllabifyWord } from '../../src/lib/syllabify.ts';

for (const { word, expected } of SYLLABIFY_TEST_VECTORS) {
  const actual = syllabifyWord(word).join('-');
  assert.equal(actual, expected, `${word} için beklenen "${expected}", bulunan "${actual}"`);
}

console.log(`Başarılı: ${SYLLABIFY_TEST_VECTORS.length} Türkçe heceleme vektörü doğrulandı.`);
