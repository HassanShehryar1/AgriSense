const API_URL = import.meta.env.VITE_API_URL ?? "/api";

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
  const token = localStorage.getItem("token");
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const listUsers = () => request<User[]>("/users");

export const createUser = (body: NewUser) =>
  request<User>("/users", { method: "POST", body: JSON.stringify(body) });

export const updateUser = (id: string, body: { role?: Role; is_active?: boolean }) =>
  request<User>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
