import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import type { AuthUser, Session, UserRole } from '../types/auth';
import { AuthError } from './authError';
import * as fake from './fakeAuthService';

// Shapes returned by the backend (backend/app/schemas.py)
type ApiUser = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  farm_id: string | null;
  preferred_language: string;
};

type ApiToken = {
  access_token: string;
  token_type: 'bearer';
  expires_at: string;
  user: ApiUser;
};

function toAuthUser(u: ApiUser): AuthUser {
  return {
    id: u.id,
    fullName: u.full_name,
    phone: u.phone,
    email: u.email,
    role: u.role,
    farmId: u.farm_id,
    preferredLanguage: u.preferred_language === 'en' ? 'en' : 'ur',
  };
}

// The server sends microseconds (…12.123456Z); trim to milliseconds so every phone can parse it.
function normalizeExpiry(raw: string): string {
  const trimmed = raw.replace(/(\.\d{3})\d+/, '$1');
  const time = new Date(trimmed).getTime();
  // If the date cannot be read, fall back to the server's 60-minute session length
  return Number.isNaN(time)
    ? new Date(Date.now() + 60 * 60 * 1000).toISOString()
    : new Date(time).toISOString();
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new AuthError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

export async function login(identifier: string, password: string): Promise<Session> {
  if (USE_FAKE_API) return fake.login(identifier, password);

  // Emails stay as typed; phone numbers lose spaces and dashes (03XX XXXXXXX -> 03XXXXXXXXX)
  const identity = identifier.includes('@')
    ? identifier.trim()
    : identifier.replace(/[\s-]/g, '');

  const res = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ identity, password }),
  });

  // 401 = wrong identity or password. 422 = password shorter than 8 characters (cannot be valid).
  if (res.status === 401 || res.status === 422) throw new AuthError('INVALID_CREDENTIALS');
  if (!res.ok) throw new AuthError('SERVER_ERROR');

  const data = (await res.json()) as ApiToken;
  return {
    token: data.access_token,
    expiresAt: normalizeExpiry(data.expires_at),
    user: toAuthUser(data.user),
  };
}

export async function logout(token: string): Promise<void> {
  if (USE_FAKE_API) return fake.logout(token);
  try {
    await request('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Offline: the phone still logs out. The server session ends by itself after 60 minutes.
  }
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  if (USE_FAKE_API) return fake.fetchCurrentUser(token);

  const res = await request('/auth/me', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (res.status === 401) throw new AuthError('SESSION_INVALID');
  if (!res.ok) throw new AuthError('SERVER_ERROR');
  return toAuthUser((await res.json()) as ApiUser);
}