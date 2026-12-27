const API_URL = import.meta.env.VITE_API_URL ?? "/api";
const TOKEN_KEY = "token";

/** Fired when the server says the session is missing or expired (HTTP 401). */
export const SESSION_EXPIRED_EVENT = "agrisense:session-expired";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export type Role = "admin" | "owner" | "supervisor" | "worker";

export interface User {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: Role;
  farm_id: string | null;
  preferred_language: string;
  is_active: boolean;
}

export interface NewUser {
  full_name: string;
  phone: string;
  email?: string;
  password: string;
  role: Role;
  farm_id?: string;
  preferred_language: "ur" | "en";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401 && token) {
    clearToken();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : `Request failed (${res.status})`;
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- Authentication (AU-01, AU-04) ----------

export interface CurrentUser {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: Role;
  farm_id: string | null;
  preferred_language: string;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: CurrentUser;
}

export async function login(identity: string, password: string): Promise<CurrentUser> {
  const data = await request<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ identity, password }),
  });
  saveToken(data.access_token);
  return data.user;
}

export const fetchMe = () => request<CurrentUser>("/auth/me");

export async function logout(): Promise<void> {
  try {
    if (getToken()) await request<void>("/auth/logout", { method: "POST" });
  } finally {
    clearToken();
  }
}

// ---------- Password reset (AU-06) ----------

/** dev_code is only filled on a test server (DEV_RESET_CODES=true). */
export const requestPasswordReset = (identity: string) =>
  request<{ message: string; dev_code: string | null }>("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ identity }),
  });

export const confirmPasswordReset = (identity: string, code: string, new_password: string) =>
  request<void>("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ identity, code, new_password }),
  });

// ---------- Farms (FM-01) ----------

export interface Farm {
  id: string;
  name: string;
  district: string | null;
  tehsil: string | null;
  village: string | null;
}

export const listFarms = () => request<Farm[]>("/farms");

export const listUsers = () => request<User[]>("/users");

export const createUser = (body: NewUser) =>
  request<User>("/users", { method: "POST", body: JSON.stringify(body) });

export const updateUser = (id: string, body: { role?: Role; is_active?: boolean }) =>
  request<User>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
