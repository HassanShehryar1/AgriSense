import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import { offline } from '../storage/offline';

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
export type Movement = Omit<MovementInput, 'quantity'> & { id: string; quantity: string; created_at: string };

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
export const stockApi = resource<StockItem, StockInput>('/inventory/items');

export const createFeeding = (t: string, body: FeedingInput) => call(t, '/dairy/feeding', 'POST', body);
export const listHealth = (t: string) => read<HealthEvent[]>(t, '/dairy/health');
export const createHealth = (t: string, body: HealthInput) => call(t, '/dairy/health', 'POST', body);
export const createMovement = (t: string, body: MovementInput) => call(t, '/inventory/movements', 'POST', body);
export const listMovements = (t: string, itemId: string) => read<Movement[]>(t, `/inventory/movements?item_id=${itemId}`);
