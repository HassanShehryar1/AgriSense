import { USE_FAKE_API } from '../config';
import { normalizeCode, normalizeIdentity } from '../utils/passwordReset';
import { AuthError } from './authError';
import { request } from './authService';
import * as fake from './fakeAuthService';

// AG-37: calls the password reset API (AG-36)

function post(path: string, body: object): Promise<Response> {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Asks for a code. Returns the code only on a test server (DEV_RESET_CODES=true), otherwise null. */
export async function requestReset(identity: string): Promise<string | null> {
  if (USE_FAKE_API) return fake.requestReset();
  const res = await post('/auth/password-reset/request', { identity: normalizeIdentity(identity) });
  if (!res.ok) throw new AuthError('SERVER_ERROR');
  return ((await res.json()) as { dev_code: string | null }).dev_code;
}

export async function confirmReset(identity: string, code: string, password: string): Promise<void> {
  if (USE_FAKE_API) return fake.confirmReset(normalizeIdentity(identity), normalizeCode(code), password);
  const res = await post('/auth/password-reset/confirm', {
    identity: normalizeIdentity(identity),
    code: normalizeCode(code),
    new_password: password,
  });
  if (res.status === 400 || res.status === 422) throw new AuthError('INVALID_CODE');
  if (!res.ok) throw new AuthError('SERVER_ERROR');
}
