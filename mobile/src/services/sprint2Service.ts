import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import type { LocalRecord, RecordKind } from '../storage/localStore';
import { addWaiting, stockAfter } from '../storage/mergeLocal';
import { offline } from '../storage/offline';
import { syncQueue } from '../storage/sync';

// Dairy and inventory records (S2-9 to S2-17).

export type AnimalStatus = 'active' | 'sold' | 'deceased' | 'inactive';
type Archivable = { id: string; archived: boolean };
export type Shed = Archivable & { name: string; capacity: number | null };
export type AnimalGroup = Archivable & { name: string; shed_id: string | null; purpose: string | null };
export type Animal = Archivable & {
  tag_number: string;
  group_id: string | null;
  shed_id: string | null;
  breed: string | null;
  birth_date: string | null;
  sex: string | null;
  status: AnimalStatus;
};
// The API sends decimals as text, e.g. '90.000'
export type StockItem = Archivable & {
  name: string;
  category: string;
  unit: string;
  quantity: string;
  reorder_level: string | null;
  low_stock: boolean;
};
export type HealthEvent = {
  id: string;
  animal_id: string;
  event_type: string;
  event_date: string;
  notes: string | null;
  treatment: string | null;
  waiting?: boolean; // still on this phone (AG-39)
};
export type MovementType = 'receive' | 'issue' | 'waste' | 'adjustment';

// A PUT replaces the whole record, so every editable value is required here:
// leaving out shed_id or group_id would remove the link.
export type ShedInput = { name: string; capacity: number | null };
export type GroupInput = { name: string; shed_id: string | null; purpose: string | null };
export type AnimalInput = {
  tag_number: string;
  group_id: string | null;
  shed_id: string | null;
  breed: string | null;
  birth_date: string | null;
  sex: string | null;
  status: AnimalStatus;
};
export type StockInput = {
  name: string;
  category: string;
  unit: string;
  reorder_level: number | null;
  quantity?: number; // opening quantity; later changes are stock movements
};
export type FeedingInput = {
  group_id: string | null;
  animal_id: string | null;
  feed_type: string;
  quantity_kg: number;
  feeding_date: string;
  issue_note: string | null;
};
export type HealthInput = {
  animal_id: string;
  event_type: string;
  event_date: string;
  notes: string | null;
  treatment: string | null;
};
export type MovementInput = {
  item_id: string;
  movement_type: MovementType;
  quantity: number;
  reason: string | null;
  reference_type: 'field' | 'animal' | null;
  reference_id: string | null;
};
export type Movement = Omit<MovementInput, 'quantity'> & { id: string; quantity: string; created_at: string; waiting?: boolean };

export class RecordError extends Error {
  constructor(
    public code:
      | 'SESSION_INVALID'
      | 'ACCESS_DENIED'
      | 'CONFLICT'
      | 'VALIDATION'
      | 'NETWORK_ERROR'
      | 'SERVER_ERROR'
  ) {
    super(code);
  }
}

function errorForStatus(status: number): RecordError {
  if (status === 401) return new RecordError('SESSION_INVALID');
  if (status === 403) return new RecordError('ACCESS_DENIED');
  if (status === 409) return new RecordError('CONFLICT');
  if (status === 422) return new RecordError('VALIDATION');
  return new RecordError('SERVER_ERROR');
}

async function call<T>(token: string, path: string, method = 'GET', body?: object): Promise<T> {
  if (USE_FAKE_API) return [] as T; // these records have no fake data
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new RecordError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw errorForStatus(response.status);
  return response.json() as Promise<T>;
}

/** A GET that also works offline, with the last saved answer */
const read = <T>(token: string, path: string) => offline.read(path, () => call<T>(token, path));

// Create, edit, archive and restore work the same way for these four
function resource<Row, Input extends object>(path: string) {
  return {
    /** Archived rows are included; screens filter them */
    list: (t: string) => read<Row[]>(t, `${path}?include_archived=true`),
    save: (t: string, id: string | undefined, body: Input) =>
      id ? call<Row>(t, `${path}/${id}`, 'PUT', body) : call<Row>(t, path, 'POST', body),
    setArchived: (t: string, id: string, archived: boolean) =>
      call<Row>(t, `${path}/${id}/${archived ? 'archive' : 'restore'}`, 'POST'),
  };
}

export const shedsApi = resource<Shed, ShedInput>('/dairy/sheds');
export const groupsApi = resource<AnimalGroup, GroupInput>('/dairy/groups');
export const animalsApi = resource<Animal, AnimalInput>('/dairy/animals');
const stockItems = resource<StockItem, StockInput>('/inventory/items');
export const stockApi = {
  ...stockItems,
  /** Quantities include movements that are still on the phone */
  async list(t: string): Promise<StockItem[]> {
    const rows = await stockItems.list(t);
    const local = await syncQueue.listLocal('stock_movement');
    return rows.map((item) => {
      if (!local.some((r) => r.parentId === item.id && r.status === 'pending')) return item;
      const quantity = stockAfter(item.quantity, item.id, local);
      const low = item.reorder_level !== null && Number(quantity) <= Number(item.reorder_level);
      return { ...item, quantity, low_stock: low };
    });
  },
};

/** Saved on the phone first, so it also works without internet (AG-39) */
async function create(t: string, kind: RecordKind, parentId: string | null, path: string, body: object): Promise<void> {
  const result = await syncQueue.save(kind, parentId, body);
  if (result === null) await call(t, path, 'POST', body); // no local storage (web, demo data)
  else if (result.status === 'rejected') throw errorForStatus(result.code ?? 422);
}

export const createFeeding = (t: string, body: FeedingInput) =>
  create(t, 'feeding', body.group_id ?? body.animal_id, '/dairy/feeding', body);
export async function listHealth(t: string): Promise<HealthEvent[]> {
  const rows = await read<HealthEvent[]>(t, '/dairy/health');
  const toRow = (r: LocalRecord): HealthEvent => ({ ...(r.payload as HealthInput), id: r.id, waiting: true });
  return addWaiting(rows, await syncQueue.listLocal('health'), toRow).sort((a, b) =>
    b.event_date.localeCompare(a.event_date)
  );
}
export const createHealth = (t: string, body: HealthInput) =>
  create(t, 'health', body.animal_id, '/dairy/health', body);
export const createMovement = (t: string, body: MovementInput) =>
  create(t, 'stock_movement', body.item_id, '/inventory/movements', body);
export async function listMovements(t: string, itemId: string): Promise<Movement[]> {
  const rows = await read<Movement[]>(t, `/inventory/movements?item_id=${itemId}`);
  const local = (await syncQueue.listLocal('stock_movement')).filter((r) => r.parentId === itemId);
  const toRow = (r: LocalRecord): Movement => {
    const p = r.payload as MovementInput;
    return { ...p, quantity: String(p.quantity), id: r.id, created_at: r.createdAt, waiting: true };
  };
  return addWaiting(rows, local, toRow).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}
