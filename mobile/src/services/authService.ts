import type { AuthUser, Session } from '../types/auth';

// TEMPORARY: fake login until the real login API (AG-6) is connected.
// When the real API is wired in, only this file changes (login and logout).

const SESSION_HOURS = 12;
const DEMO_PASSWORD = 'demo1234';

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

export class AuthError extends Error {}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function login(identifier: string, password: string): Promise<Session> {
  await wait(600); // pretend network delay
  const key = identifier.trim().toLowerCase();
  const user = DEMO_USERS.find(
    (u) => u.phone === key || u.email?.toLowerCase() === key
  );
  if (!user || password !== DEMO_PASSWORD) {
    throw new AuthError('INVALID_CREDENTIALS');
  }
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000).toISOString();
  return { token: `demo-token-${user.id}`, expiresAt, user };
}

export async function logout(_token: string): Promise<void> {
  await wait(300);
}