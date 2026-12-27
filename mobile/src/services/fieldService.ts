import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import { offline } from '../storage/offline';
import type { AreaUnit } from '../types/farm';
import type { Field, FieldInput } from '../types/field';
import { getFarm } from './farmService';
import { fakeActiveSeason } from './seasonService';

// AG-17: talks to the fields API from AG-16 (GET/POST /fields, GET/PUT /fields/{id}).

export class FieldError extends Error {
  constructor(
    code:
      | 'SESSION_INVALID'
      | 'ACCESS_DENIED'
      | 'NOT_FOUND'
      | 'VALIDATION'
      | 'NAME_TAKEN'
      | 'ARCHIVED'
      | 'NETWORK_ERROR'
      | 'SERVER_ERROR'
  ) {
    super(code);
  }
}

type ApiField = {
  id: string;
  name: string;
  area: number;
  area_unit: AreaUnit;
  area_acres: number;
  active_season: {
    id: string;
    season_type: 'rabi' | 'kharif';
    crop: string;
    start_date: string;
    end_date: string;
  } | null;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new FieldError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function errorForStatus(status: number): FieldError {
  if (status === 401) return new FieldError('SESSION_INVALID');
  if (status === 403) return new FieldError('ACCESS_DENIED');
  if (status === 404) return new FieldError('NOT_FOUND');
  if (status === 409) return new FieldError('NAME_TAKEN');
  if (status === 422) return new FieldError('VALIDATION');
  return new FieldError('SERVER_ERROR');
}

function fromApi(f: ApiField): Field {
  return {
    id: f.id,
    name: f.name,
    area: f.area,
    areaUnit: f.area_unit,
    areaAcres: f.area_acres,
    activeSeason: f.active_season
      ? {
          id: f.active_season.id,
          seasonType: f.active_season.season_type,
          crop: f.active_season.crop,
          startDate: f.active_season.start_date,
          endDate: f.active_season.end_date,
        }
      : null,
  };
}

function headers(token: string, json = false): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

// ---------- Fake data (used while EXPO_PUBLIC_USE_FAKE_API is not 'false') ----------
// Same rule as the server: saved in acres, shown in the farm's unit.
// Factors match backend/app/units.py (1 acre = 8 kanal, 1 hectare = 2.4710538147 acres).
const ACRES_PER_UNIT: Record<AreaUnit, number> = {
  acre: 1,
  kanal: 0.125,
  hectare: 2.4710538147,
};
const round = (n: number, places: number) => Number(n.toFixed(places));
let fakeFields: { id: string; name: string; areaAcres: number }[] = [
  { id: 'f1', name: 'Field 1', areaAcres: 12 },
  { id: 'f2', name: 'Field 2', areaAcres: 8 },
];
let fakeId = 3;

async function fakeView(token: string, f: { id: string; name: string; areaAcres: number }) {
  const unit = (await getFarm(token)).areaUnit;
  return {
    id: f.id,
    name: f.name,
    area: round(f.areaAcres / ACRES_PER_UNIT[unit], 2),
    areaUnit: unit,
    areaAcres: f.areaAcres,
    activeSeason: fakeActiveSeason(f.id),
  };
}

async function fakeSave(token: string, input: FieldInput, id?: string): Promise<Field> {
  await wait(400);
  const name = input.name.trim();
  if (fakeFields.some((f) => f.id !== id && f.name.toLowerCase() === name.toLowerCase())) {
    throw new FieldError('NAME_TAKEN');
  }
  const unit = (await getFarm(token)).areaUnit;
  const areaAcres = round(input.area * ACRES_PER_UNIT[unit], 4);
  if (id) {
    const field = fakeFields.find((f) => f.id === id);
    if (!field) throw new FieldError('NOT_FOUND');
    field.name = name;
    field.areaAcres = areaAcres;
    return fakeView(token, field);
  }
  const created = { id: `f${fakeId++}`, name, areaAcres };
  fakeFields = [...fakeFields, created];
  return fakeView(token, created);
}

// ---------- API ----------

export const listFields = (token: string): Promise<Field[]> =>
  offline.read('fields', () => fetchFields(token));

async function fetchFields(token: string): Promise<Field[]> {
  if (USE_FAKE_API) {
    await wait(400);
    const sorted = [...fakeFields].sort((a, b) => a.name.localeCompare(b.name));
    return Promise.all(sorted.map((f) => fakeView(token, f)));
  }
  const res = await request('/fields', { headers: headers(token) });
  if (!res.ok) throw errorForStatus(res.status);
  return ((await res.json()) as ApiField[]).map(fromApi);
}

export const getField = (token: string, id: string): Promise<Field> =>
  offline.read(`field:${id}`, () => fetchField(token, id));

async function fetchField(token: string, id: string): Promise<Field> {
  if (USE_FAKE_API) {
    await wait(300);
    const field = fakeFields.find((f) => f.id === id);
    if (!field) throw new FieldError('NOT_FOUND');
    return fakeView(token, field);
  }
  const res = await request(`/fields/${id}`, { headers: headers(token) });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiField);
}

export async function createField(token: string, input: FieldInput): Promise<Field> {
  if (USE_FAKE_API) return fakeSave(token, input);
  const res = await request('/fields', {
    method: 'POST',
    headers: headers(token, true),
    body: JSON.stringify({ name: input.name.trim(), area: input.area }),
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiField);
}

export async function updateField(token: string, id: string, input: FieldInput): Promise<Field> {
  if (USE_FAKE_API) return fakeSave(token, input, id);
  const res = await request(`/fields/${id}`, {
    method: 'PUT',
    headers: headers(token, true),
    body: JSON.stringify({ name: input.name.trim(), area: input.area }),
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiField);
}

// AG-20 / FM-05: hide the field from the list; its seasons and records are kept.
export async function archiveField(token: string, id: string): Promise<void> {
  if (USE_FAKE_API) {
    await wait(400);
    fakeFields = fakeFields.filter((f) => f.id !== id);
    return;
  }
  const res = await request(`/fields/${id}/archive`, { method: 'POST', headers: headers(token) });
  if (!res.ok) throw errorForStatus(res.status);
}
