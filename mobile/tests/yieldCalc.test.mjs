// AG-23 tests for the yield calculation on the harvest screen (PID8).
// Run with: npm test   (Node's built-in test runner; TypeScript is compiled by tests/importTs.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './importTs.mjs';

const { parseDecimal, totalHarvest, yieldPerArea } = await importTs('../src/utils/yieldCalc.ts');

test('yield per acre: 480 kg on 12 acres is 40 kg/acre', () => {
  assert.equal(yieldPerArea(480, 12), 40);
});

test('yield in maund: 12 maund on 12 acres is 1 maund/acre', () => {
  assert.equal(yieldPerArea(12, 12), 1);
});

test('yield per kanal matches the server rounding (12 maund / 96 kanal = 0.13)', () => {
  assert.equal(yieldPerArea(12, 96), 0.13);
});

test('rounds to 2 decimals: 100 on 3 acres is 33.33', () => {
  assert.equal(yieldPerArea(100, 3), 33.33);
});

test('half up: 1.005 per acre rounds to 1.01', () => {
  assert.equal(yieldPerArea(1.005, 1), 1.01);
});

test('very small yields round to 0 instead of breaking', () => {
  assert.equal(yieldPerArea(0.01, 100000), 0);
});

test('no yield until a quantity greater than 0 is entered', () => {
  assert.equal(yieldPerArea(null, 12), null);
  assert.equal(yieldPerArea(0, 12), null);
  assert.equal(yieldPerArea(-5, 12), null);
  assert.equal(yieldPerArea(NaN, 12), null);
});

test('no yield if the field area is missing or 0', () => {
  assert.equal(yieldPerArea(480, 0), null);
  assert.equal(yieldPerArea(480, NaN), null);
});

test('parseDecimal reads what farmers type', () => {
  assert.equal(parseDecimal('480'), 480);
  assert.equal(parseDecimal(' 12.5 '), 12.5);
  assert.equal(parseDecimal('12,5'), 12.5); // comma as decimal point
  assert.equal(parseDecimal('.5'), 0.5);
  assert.equal(parseDecimal(''), null);
  assert.equal(parseDecimal('   '), null);
  assert.ok(Number.isNaN(parseDecimal('abc')));
  assert.ok(Number.isNaN(parseDecimal('12kg')));
  assert.ok(Number.isNaN(parseDecimal('-3')));
});

test('totalHarvest adds up several harvests', () => {
  assert.equal(totalHarvest([300, 180]), 480);
  assert.equal(totalHarvest([0.1, 0.2]), 0.3);
  assert.equal(totalHarvest([]), 0);
  assert.equal(totalHarvest([null, 50]), 50);
});
