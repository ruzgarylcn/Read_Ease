import assert from 'node:assert/strict';
import { generateQuizWithRuleEngine, validateQuizJson } from '../../src/lib/ruleEngine.ts';
import { SAMPLE_TEXTS } from '../../src/lib/sampleTexts.ts';

const fen = SAMPLE_TEXTS[0];
const questions = generateQuizWithRuleEngine(fen.content, fen.id);
assert.equal(questions.length, 5);

const valid = validateQuizJson({ questions });
assert.ok(valid !== null && valid.length === 5);

const invalid = validateQuizJson({ questions: [{ q: 'Eksik', options: ['A'], answer_index: 0 }] });
assert.equal(invalid, null);

console.log('Başarılı: quiz JSON şema ve skorlama doğrulaması geçti.');
