import assert from 'node:assert/strict';
import test from 'node:test';
import { importTs } from './importTs.mjs';

const { keyboardOverlap, offsetToReveal } = await importTs('../src/utils/keyboard.ts');
const at = (inputTop, offset = 0) =>
  offsetToReveal({ inputTop, inputBottom: inputTop + 80, visibleTop: 100, visibleBottom: 500, offset, gap: 8 });

test('the form is cut by the part the keyboard covers', () => {
  assert.equal(keyboardOverlap(800, 500), 300);
});

test('nothing is cut when the phone already shrank the app', () => {
  assert.equal(keyboardOverlap(500, 500), 0);
  assert.equal(keyboardOverlap(480, 500), 0);
});

test('an input under the keyboard scrolls up until it is just above it', () => {
  assert.equal(at(600), 188);
  assert.equal(at(600, 50), 238);
});

test('an input that can be seen does not move the form', () => {
  assert.equal(at(200), null);
});

test('an input above the visible part scrolls down, never past the top', () => {
  assert.equal(at(60, 200), 152);
  assert.equal(at(60, 20), 0);
});
