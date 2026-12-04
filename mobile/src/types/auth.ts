export type UserRole = 'admin' | 'owner' | 'supervisor' | 'worker';

export type AuthUser = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: UserRole;
  farmId: string | null;
  preferredLanguage: 'ur' | 'en';
};

export type Session = {
  token: string;
  expiresAt: string; // ISO date string
  user: AuthUser;
};