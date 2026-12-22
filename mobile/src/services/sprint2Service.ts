import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';

export type Shed = { id: string; name: string; capacity: number | null; status: string };
export type AnimalGroup = { id: string; name: string; shed_id: string | null; purpose: string | null };
export type Animal = { id: string; tag_number: string; group_id: string | null; shed_id: string | null; breed: string | null; status: string };
export type StockItem = { id: string; name: string; category: string; unit: string; quantity: number; reorder_level: number | null; low_stock: boolean };

async function request(token: string, path: string, init: RequestInit = {}) {
  if (USE_FAKE_API) return { ok: true, status: 200, json: async () => [] } as Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers } });
  } finally { clearTimeout(timer); }
}
async function call<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await request(token, path, init);
  if (!response.ok) throw new Error(response.status === 401 ? 'SESSION_INVALID' : response.status === 403 ? 'ACCESS_DENIED' : 'REQUEST_FAILED');
  return response.json() as Promise<T>;
}
export const listSheds = (t: string) => call<Shed[]>(t, '/dairy/sheds');
export const createShed = (t: string, body: { name: string; capacity?: number }) => call<Shed>(t, '/dairy/sheds', { method: 'POST', body: JSON.stringify(body) });
export const listGroups = (t: string) => call<AnimalGroup[]>(t, '/dairy/groups');
export const createGroup = (t: string, body: { name: string; shed_id?: string; purpose?: string }) => call<AnimalGroup>(t, '/dairy/groups', { method: 'POST', body: JSON.stringify(body) });
export const listAnimals = (t: string) => call<Animal[]>(t, '/dairy/animals');
export const createAnimal = (t: string, body: Record<string, unknown>) => call<Animal>(t, '/dairy/animals', { method: 'POST', body: JSON.stringify(body) });
export const listStock = (t: string) => call<StockItem[]>(t, '/inventory/items');
export const createStock = (t: string, body: Record<string, unknown>) => call<StockItem>(t, '/inventory/items', { method: 'POST', body: JSON.stringify(body) });
export const createMovement = (t: string, body: Record<string, unknown>) => call(t, '/inventory/movements', { method: 'POST', body: JSON.stringify(body) });
export const createFeeding = (t: string, body: Record<string, unknown>) => call(t, '/dairy/feeding', { method: 'POST', body: JSON.stringify(body) });
export const createHealth = (t: string, body: Record<string, unknown>) => call(t, '/dairy/health', { method: 'POST', body: JSON.stringify(body) });
