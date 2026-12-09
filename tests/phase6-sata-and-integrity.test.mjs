import assert from 'node:assert/strict';
import { validateSataSelection, extractRequiredSataCount } from '../src/lib/attempts/sata-validation.ts';

let passed = 0;

function test(name, fn) {
  fn();
  console.log(`[PASS] ${name}`);
  passed++;
}

console.log('=== PHASE 6: SATA & EXAM MODE INTEGRITY REGRESSION TESTS ===');

test('1. Exam Mode SATA without explicit count in stem or withheld metadata allows >= 1 selection and rejects 0', () => {
  const sanitizedExamSata = {
    questionType: 'MultipleResponse',
    stem: 'Which nursing interventions should the nurse implement for this client? Select all that apply.',
    options: [
      { id: 'opt-1', optionText: 'Option 1' },
      { id: 'opt-2', optionText: 'Option 2' },
      { id: 'opt-3', optionText: 'Option 3' },
      { id: 'opt-4', optionText: 'Option 4' },
    ],
  };

  assert.equal(extractRequiredSataCount(sanitizedExamSata), null);

  const zero = validateSataSelection(sanitizedExamSata, JSON.stringify([]));
  assert.equal(zero.isValid, false);
  assert.equal(zero.requiredCount, null);

  const one = validateSataSelection(sanitizedExamSata, JSON.stringify(['opt-1']));
  assert.equal(one.isValid, true);
  assert.equal(one.requiredCount, null);
  assert.equal(one.selectedCount, 1);

  const three = validateSataSelection(sanitizedExamSata, JSON.stringify(['opt-1', 'opt-2', 'opt-3']));
  assert.equal(three.isValid, true);
  assert.equal(three.selectedCount, 3);
});

test('2. Authoritative count in stem or metadata still enforces exact count', () => {
  const explicitStemSata = {
    questionType: 'SATA',
    stem: 'Which findings indicate fluid overload? (Select 2)',
    options: [
      { id: 'a', optionText: 'A' },
      { id: 'b', optionText: 'B' },
      { id: 'c', optionText: 'C' },
    ],
  };

  assert.equal(extractRequiredSataCount(explicitStemSata), 2);
  assert.equal(validateSataSelection(explicitStemSata, JSON.stringify(['a'])).isValid, false);
  assert.equal(validateSataSelection(explicitStemSata, JSON.stringify(['a', 'b'])).isValid, true);
});

console.log(`Phase 6 SATA & Integrity Tests: ${passed} passed.`);
