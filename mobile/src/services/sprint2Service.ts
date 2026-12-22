import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';

export type Shed = { id: string; name: string; capacity: number | null; status: string; archived?: boolean; archived_at?: string | null };
export type AnimalGroup = { id: string; name: string; shed_id: string | null; purpose: string | null; archived?: boolean; archived_at?: string | null };
export type Animal = { id: string; tag_number: string; group_id: string | null; shed_id: string | null; breed: string | null; status: string; archived?: boolean; archived_at?: string | null };
export type StockItem = { id: string; name: string; category: string; unit: string; quantity: number; reorder_level: number | null; low_stock: boolean; archived?: boolean; archived_at?: string | null };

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
  if (!response.ok) throw new Error(response.status === 401 ? 'SESSION_INVALID' : response.status === 403 ? 'ACCESS_DENIED' : response.status === 409 ? 'CONFLICT' : 'REQUEST_FAILED');
  return response.json() as Promise<T>;
}
const post = <T>(t: string, path: string) => call<T>(t, path, { method: 'POST' });
const put = <T>(t: string, path: string, body: Record<string, unknown>) => call<T>(t, path, { method: 'PUT', body: JSON.stringify(body) });

export const listSheds = (t: string, archived = false) => call<Shed[]>(t, `/dairy/sheds?include_archived=${archived}`);
export const createShed = (t: string, body: { name: string; capacity?: number }) => call<Shed>(t, '/dairy/sheds', { method: 'POST', body: JSON.stringify(body) });
export const updateShed = (t: string, id: string, body: { name: string; capacity?: number }) => put<Shed>(t, `/dairy/sheds/${id}`, body);
export const archiveShed = (t: string, id: string) => post<Shed>(t, `/dairy/sheds/${id}/archive`);
export const restoreShed = (t: string, id: string) => post<Shed>(t, `/dairy/sheds/${id}/restore`);

export const listGroups = (t: string, archived = false) => call<AnimalGroup[]>(t, `/dairy/groups?include_archived=${archived}`);
export const createGroup = (t: string, body: { name: string; shed_id?: string; purpose?: string }) => call<AnimalGroup>(t, '/dairy/groups', { method: 'POST', body: JSON.stringify(body) });
export const updateGroup = (t: string, id: string, body: { name: string; shed_id?: string; purpose?: string }) => put<AnimalGroup>(t, `/dairy/groups/${id}`, body);
export const archiveGroup = (t: string, id: string) => post<AnimalGroup>(t, `/dairy/groups/${id}/archive`);
export const restoreGroup = (t: string, id: string) => post<AnimalGroup>(t, `/dairy/groups/${id}/restore`);

export const listAnimals = (t: string, archived = false) => call<Animal[]>(t, `/dairy/animals?include_archived=${archived}`);
export const createAnimal = (t: string, body: Record<string, unknown>) => call<Animal>(t, '/dairy/animals', { method: 'POST', body: JSON.stringify(body) });
export const updateAnimal = (t: string, id: string, body: Record<string, unknown>) => put<Animal>(t, `/dairy/animals/${id}`, body);
export const archiveAnimal = (t: string, id: string) => post<Animal>(t, `/dairy/animals/${id}/archive`);
export const restoreAnimal = (t: string, id: string) => post<Animal>(t, `/dairy/animals/${id}/restore`);

export const listStock = (t: string, archived = false) => call<StockItem[]>(t, `/inventory/items?include_archived=${archived}`);
export const createStock = (t: string, body: Record<string, unknown>) => call<StockItem>(t, '/inventory/items', { method: 'POST', body: JSON.stringify(body) });
export const updateStock = (t: string, id: string, body: Record<string, unknown>) => put<StockItem>(t, `/inventory/items/${id}`, body);
export const archiveStock = (t: string, id: string) => post<StockItem>(t, `/inventory/items/${id}/archive`);
export const restoreStock = (t: string, id: string) => post<StockItem>(t, `/inventory/items/${id}/restore`);
export const createMovement = (t: string, body: Record<string, unknown>) => call(t, '/inventory/movements', { method: 'POST', body: JSON.stringify(body) });
export const createFeeding = (t: string, body: Record<string, unknown>) => call(t, '/dairy/feeding', { method: 'POST', body: JSON.stringify(body) });
export const createHealth = (t: string, body: Record<string, unknown>) => call(t, '/dairy/health', { method: 'POST', body: JSON.stringify(body) });
