// AG-33 / LA-01: the language choice is remembered. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './importTs.mjs';

const { pickLanguage } = await importTs('../src/i18n/pickLanguage.ts');
const { strings } = await importTs('../src/i18n/strings.ts');

test('the language picked on the phone wins over the account language', () => {
  assert.equal(pickLanguage('ur', 'en'), 'ur');
  assert.equal(pickLanguage('en', 'ur'), 'en');
});

test('the account language is used until the user picks one', () => {
  assert.equal(pickLanguage(null, 'ur'), 'ur');
  assert.equal(pickLanguage(null, null), 'en');
});

test('every text exists in both languages', () => {
  assert.deepEqual(Object.keys(strings.ur).sort(), Object.keys(strings.en).sort());
  for (const [key, text] of Object.entries(strings.ur)) assert.notEqual(text.trim(), '', key);
});
