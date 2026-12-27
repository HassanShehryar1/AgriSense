// AG-34 / AG-40: tests for the rupee and unit formatting and the text placeholders.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './importTs.mjs';

const { formatNumber, formatRupees, formatQuantity } = await importTs('../src/utils/format.ts');
const { interpolate } = await importTs('../src/i18n/interpolate.ts');

test('numbers use Pakistani grouping (lakh and crore)', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(999), '999');
  assert.equal(formatNumber(1000), '1,000');
  assert.equal(formatNumber(12345), '12,345');
  assert.equal(formatNumber(100000), '1,00,000');
  assert.equal(formatNumber(1234567), '12,34,567');
});

test('decimals and negative numbers', () => {
  assert.equal(formatNumber(150000.5, 2), '1,50,000.50');
  assert.equal(formatNumber(-1500), '-1,500');
  assert.equal(formatNumber(-0.001), '0');
});

test('invalid numbers give an empty text', () => {
  assert.equal(formatNumber(NaN), '');
  assert.equal(formatNumber(Infinity), '');
  assert.equal(formatRupees(NaN, 'en', 'Rs'), '');
  assert.equal(formatQuantity(NaN, 'kg'), '');
});

test('rupees: English puts Rs first, Urdu puts the word last', () => {
  assert.equal(formatRupees(1500, 'en', 'Rs'), 'Rs 1,500');
  assert.equal(formatRupees(150000, 'ur', 'PKR'), '1,50,000 PKR');
  assert.equal(formatRupees(0, 'en', 'Rs'), 'Rs 0');
});

test('rupees show 2 decimals only when there are paisa', () => {
  assert.equal(formatRupees(99.5, 'en', 'Rs'), 'Rs 99.50');
  assert.equal(formatRupees(100, 'en', 'Rs'), 'Rs 100');
});

test('quantities drop needless zeros and round to 2 decimals', () => {
  assert.equal(formatQuantity(12, 'kg'), '12 kg');
  assert.equal(formatQuantity(12.5, 'kg'), '12.5 kg');
  assert.equal(formatQuantity(0.13, 'maund'), '0.13 maund');
  assert.equal(formatQuantity(33.333, 'kg'), '33.33 kg');
  assert.equal(formatQuantity(1250, 'kg'), '1,250 kg');
});

test('interpolate fills {placeholders}', () => {
  assert.equal(interpolate('{name} will be hidden', { name: 'Field 5' }), 'Field 5 will be hidden');
  assert.equal(interpolate('{n} fields', { n: 3 }), '3 fields');
  assert.equal(interpolate('{a} and {b}', { a: 'x' }), 'x and {b}');
  assert.equal(interpolate('no placeholders', { a: 'x' }), 'no placeholders');
});