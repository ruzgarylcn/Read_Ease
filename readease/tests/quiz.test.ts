import assert from 'node:assert/strict';
import { generateQuizWithRuleEngine, validateQuizJson } from '../../src/lib/ruleEngine.ts';
import { SAMPLE_TEXTS } from '../../src/lib/sampleTexts.ts';

const fen = SAMPLE_TEXTS[0];
const firstRun = generateQuizWithRuleEngine(fen.content, fen.id);
assert.equal(firstRun.questions.length, 5);
assert.equal(firstRun.questionKind, 'comprehension');

const valid = validateQuizJson({ questions: firstRun.questions });
assert.ok(valid !== null && valid.length === 5);

const invalid = validateQuizJson({ questions: [{ q: 'Eksik', options: ['A'], answer_index: 0 }] });
assert.equal(invalid, null);

// Örnek metin şık karıştırma + doğru answer_index eşleşmesi kontrolü
const seenFirstIdx = new Set<number>();
for (let i = 0; i < 20; i++) {
  const result = generateQuizWithRuleEngine(fen.content, fen.id);
  const q0 = result.questions[0];
  assert.equal(q0.options[q0.answer_index], 'Fotosentez', 'Karıştırma sonrası doğru şık eşleşmeli');
  assert.equal(new Set(q0.options).size, 4, '4 şık benzersiz olmalı');
  seenFirstIdx.add(q0.answer_index);
}
assert.ok(seenFirstIdx.size >= 2, 'Örnek sorularda şık sırası karıştırılmalı');

console.log('Başarılı: quiz JSON şema, karıştırma ve answer_index doğrulaması geçti.');
