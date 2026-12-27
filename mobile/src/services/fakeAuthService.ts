import type { AuthUser, Session } from '../types/auth';
import { AuthError } from './authError';

// Fake login used while the real backend is not reachable (see src/config.ts)

const SESSION_MINUTES = 60; // same as the real API
const DEMO_PASSWORD = 'demo1234';
const DEMO_RESET_CODE = '123456';
const changedPasswords: Record<string, string> = {}; // until the app restarts

const DEMO_USERS: AuthUser[] = [
  {
    id: 'demo-owner',
    fullName: 'Demo Owner',
    phone: '03000000001',
    email: 'owner@demo.local',
    role: 'owner',
    farmId: 'demo-farm',
    preferredLanguage: 'en',
  },
  {
    id: 'demo-supervisor',
    fullName: 'Demo Supervisor',
    phone: '03000000002',
    email: 'supervisor@demo.local',
    role: 'supervisor',
    farmId: 'demo-farm',
    preferredLanguage: 'ur',
  },
  {
    id: 'demo-worker',
    fullName: 'Demo Worker',
    phone: '03000000003',
    email: 'worker@demo.local',
    role: 'worker',
    farmId: 'demo-farm',
    preferredLanguage: 'ur',
  },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function login(identifier: string, password: string): Promise<Session> {
  await wait(600); // pretend network delay
  const key = identifier.trim().toLowerCase();
  const user = DEMO_USERS.find(
    (u) => u.phone === key || u.email?.toLowerCase() === key
  );
  if (!user || password !== (changedPasswords[user.id] ?? DEMO_PASSWORD)) {
    throw new AuthError('INVALID_CREDENTIALS');
  }
  const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000).toISOString();
  return { token: `demo-token-${user.id}`, expiresAt, user };
}

export async function logout(_token: string): Promise<void> {
  await wait(300);
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  await wait(200);
  const user = DEMO_USERS.find((u) => token === `demo-token-${u.id}`);
  if (!user) throw new AuthError('SESSION_INVALID');
  return user;
}

export async function requestReset(): Promise<string> {
  await wait(600);
  return DEMO_RESET_CODE;
}

export async function confirmReset(identity: string, code: string, password: string): Promise<void> {
  await wait(600);
  const key = identity.toLowerCase();
  const user = DEMO_USERS.find((u) => u.phone === key || u.email?.toLowerCase() === key);
  if (!user || code !== DEMO_RESET_CODE) throw new AuthError('INVALID_CODE');
  changedPasswords[user.id] = password;
}
