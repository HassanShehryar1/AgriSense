// AG-37 / AG-40: checks of the forgot-password screen. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './importTs.mjs';

const { checkReset, normalizeCode, normalizeIdentity } = await importTs('../src/utils/passwordReset.ts');

test('phone numbers lose spaces and dashes, emails stay as typed', () => {
  assert.equal(normalizeIdentity('0300 000-0001'), '03000000001');
  assert.equal(normalizeIdentity(' my-name@example.com '), 'my-name@example.com');
});

test('the code can be typed with spaces or Urdu digits', () => {
  assert.equal(normalizeCode('123 456'), '123456');
  assert.equal(normalizeCode('۱۲۳۴۵۶'), '123456');
  assert.equal(normalizeCode('١٢٣٤٥٦'), '123456');
});

test('a correct form has no errors', () => {
  assert.deepEqual(checkReset('123456', 'newpass123', 'newpass123'), {});
});

test('wrong code, short password and different passwords are caught', () => {
  assert.deepEqual(checkReset('12345', 'newpass123', 'newpass123'), { code: 'enterResetCode' });
  assert.deepEqual(checkReset('12ab56', 'newpass123', 'newpass123'), { code: 'enterResetCode' });
  assert.deepEqual(checkReset('123456', 'short', 'short'), { password: 'passwordTooShort' });
  assert.deepEqual(checkReset('123456', 'x'.repeat(129), 'x'.repeat(129)), { password: 'passwordTooLong' });
  assert.deepEqual(checkReset('123456', 'newpass123', 'newpass124'), { repeat: 'passwordsDoNotMatch' });
});
