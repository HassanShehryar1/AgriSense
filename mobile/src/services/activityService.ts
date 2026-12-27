import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import type { LocalRecord } from '../storage/localStore';
import { addWaiting } from '../storage/mergeLocal';
import { offline } from '../storage/offline';
import { syncQueue } from '../storage/sync';
import type { Activity, ActivityInput, ActivityType, SeasonYield } from '../types/activity';

// AG-22: talks to the crop activities API from AG-21
// (GET/POST /seasons/{id}/activities, GET /seasons/{id}/yield).

export class ActivityError extends Error {
  constructor(
    code:
      | 'SESSION_INVALID'
      | 'ACCESS_DENIED'
      | 'NOT_FOUND'
      | 'VALIDATION'
      | 'ARCHIVED'
      | 'NETWORK_ERROR'
      | 'SERVER_ERROR'
  ) {
    super(code);
  }
}

type ApiActivity = {
  id: string;
  season_id: string;
  activity_type: ActivityType;
  activity_date: string;
  cost_pkr: number | null;
  note: string | null;
  seed_variety: string | null;
  seed_rate: number | null;
  seed_rate_unit: string | null;
  water_source: Activity['waterSource'];
  duration_hours: number | null;
  quantity: number | null;
  quantity_unit: string | null;
  moisture_percent: number | null;
  disposition: Activity['disposition'];
  yield_per_area: number | null;
  yield_unit: string | null;
};

type ApiYield = {
  harvests: number;
  total_quantity: number;
  quantity_unit: string;
  area: number;
  area_unit: string;
  yield_per_area: number | null;
  yield_unit: string;
  total_cost_pkr: number;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new ActivityError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function errorForStatus(status: number): ActivityError {
  if (status === 401) return new ActivityError('SESSION_INVALID');
  if (status === 403) return new ActivityError('ACCESS_DENIED');
  if (status === 404) return new ActivityError('NOT_FOUND');
  if (status === 409) return new ActivityError('ARCHIVED');
  if (status === 422) return new ActivityError('VALIDATION');
  return new ActivityError('SERVER_ERROR');
}

function fromApi(a: ApiActivity): Activity {
  return {
    id: a.id,
    seasonId: a.season_id,
    type: a.activity_type,
    date: a.activity_date,
    costPkr: a.cost_pkr,
    note: a.note,
    seedVariety: a.seed_variety,
    seedRate: a.seed_rate,
    seedRateUnit: a.seed_rate_unit,
    waterSource: a.water_source,
    durationHours: a.duration_hours,
    quantity: a.quantity,
    quantityUnit: a.quantity_unit,
    moisturePercent: a.moisture_percent,
    disposition: a.disposition,
    yieldPerArea: a.yield_per_area,
    yieldUnit: a.yield_unit,
  };
}

// Only the inputs that belong to the type are sent (the API refuses the others)
function toBody(input: ActivityInput) {
  const body: Record<string, unknown> = {
    activity_type: input.type,
    activity_date: input.date,
    cost_pkr: input.costPkr ?? null,
    note: input.note?.trim() || null,
  };
  if (input.type === 'sowing') {
    body.seed_variety = input.seedVariety?.trim() || null;
    body.seed_rate = input.seedRate ?? null;
  }
  if (input.type === 'irrigation') {
    body.water_source = input.waterSource ?? null;
    body.duration_hours = input.durationHours ?? null;
  }
  if (input.type === 'harvest') {
    body.quantity = input.quantity ?? null;
    body.moisture_percent = input.moisturePercent ?? null;
    body.disposition = input.disposition ?? null;
  }
  return body;
}

const authHeaders = (token: string, json = false): Record<string, string> => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/json',
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

// ---------- Fake data (used while EXPO_PUBLIC_USE_FAKE_API is not 'false') ----------
const blank = {
  costPkr: null, note: null, seedVariety: null, seedRate: null, seedRateUnit: null,
  waterSource: null, durationHours: null, quantity: null, quantityUnit: null,
  moisturePercent: null, disposition: null, yieldPerArea: null, yieldUnit: null,
} as const;
let fakeActivities: Activity[] = [
  { ...blank, id: 'a1', seasonId: 's1', type: 'land_preparation', date: '2026-11-02', note: 'Tractor, 2 ploughings', costPkr: 8000 },
  { ...blank, id: 'a2', seasonId: 's1', type: 'sowing', date: '2026-11-08', seedVariety: 'Akbar-2019', seedRate: 50, seedRateUnit: 'kg/acre', costPkr: 15000 },
];
let fakeId = 3;

// ---------- API ----------

/** Records of this season that are still on the phone */
const waitingActivities = async (seasonId: string) =>
  (await syncQueue.listLocal('activity')).filter((r) => r.parentId === seasonId && r.status === 'pending');

function fromLocal(r: LocalRecord): Activity {
  const p = r.payload as ReturnType<typeof toBody> & { area_unit: string; weight_unit: string };
  const value = <T>(key: string) => (p[key] ?? null) as T | null;
  return {
    ...blank,
    id: r.id,
    seasonId: r.parentId ?? '',
    type: p.activity_type as ActivityType,
    date: p.activity_date as string,
    costPkr: value('cost_pkr'),
    note: value('note'),
    seedVariety: value('seed_variety'),
    seedRate: value('seed_rate'),
    seedRateUnit: value('seed_rate') === null ? null : `kg/${p.area_unit}`,
    waterSource: value('water_source'),
    durationHours: value('duration_hours'),
    quantity: value('quantity'),
    quantityUnit: value('quantity') === null ? null : p.weight_unit,
    moisturePercent: value('moisture_percent'),
    disposition: value('disposition'),
    waiting: true,
  };
}

export async function listActivities(token: string, seasonId: string): Promise<Activity[]> {
  const rows = await offline.read(`activities:${seasonId}`, () => fetchActivities(token, seasonId));
  return addWaiting(rows, await waitingActivities(seasonId), fromLocal).sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchActivities(token: string, seasonId: string): Promise<Activity[]> {
  if (USE_FAKE_API) {
    await wait(300);
    return fakeActivities
      .filter((a) => a.seasonId === seasonId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const res = await request(`/seasons/${seasonId}/activities`, { headers: authHeaders(token) });
  if (!res.ok) throw errorForStatus(res.status);
  return ((await res.json()) as ApiActivity[]).map(fromApi);
}

/** Saved on the phone first, so it also works without internet (AG-39) */
export async function createActivity(token: string, seasonId: string, input: ActivityInput): Promise<void> {
  const result = await syncQueue.save('activity', seasonId, {
    ...toBody(input),
    season_id: seasonId,
    area_unit: input.areaUnit ?? 'acre',
    weight_unit: input.weightUnit ?? 'kg',
  });
  if (result === null) await postActivity(token, seasonId, input);
  else if (result.status === 'rejected') throw errorForStatus(result.code ?? 422);
}

/** Without local storage: demo data and `expo start --web` */
async function postActivity(token: string, seasonId: string, input: ActivityInput): Promise<Activity> {
  if (USE_FAKE_API) {
    await wait(400);
    const b = toBody(input);
    const created: Activity = {
      ...blank,
      id: `a${fakeId++}`,
      seasonId,
      type: input.type,
      date: input.date,
      costPkr: (b.cost_pkr as number | null) ?? null,
      note: (b.note as string | null) ?? null,
      seedVariety: (b.seed_variety as string | null) ?? null,
      seedRate: (b.seed_rate as number | null) ?? null,
      seedRateUnit: input.type === 'sowing' && b.seed_rate != null ? 'kg/acre' : null,
      waterSource: (b.water_source as Activity['waterSource']) ?? null,
      durationHours: (b.duration_hours as number | null) ?? null,
      quantity: (b.quantity as number | null) ?? null,
      quantityUnit: input.type === 'harvest' ? 'kg' : null,
      moisturePercent: (b.moisture_percent as number | null) ?? null,
      disposition: (b.disposition as Activity['disposition']) ?? null,
      // fake field f1 is 12 acres
      yieldPerArea: input.type === 'harvest' && b.quantity != null ? Number(((b.quantity as number) / 12).toFixed(2)) : null,
      yieldUnit: input.type === 'harvest' ? 'kg/acre' : null,
    };
    fakeActivities = [...fakeActivities, created];
    return created;
  }
  const res = await request(`/seasons/${seasonId}/activities`, {
    method: 'POST',
    headers: authHeaders(token, true),
    body: JSON.stringify(toBody(input)),
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiActivity);
}

/** The cost includes records that are still on the phone. The yield is calculated by the server. */
export async function getSeasonYield(token: string, seasonId: string): Promise<SeasonYield> {
  const totals = await offline.read(`yield:${seasonId}`, () => fetchSeasonYield(token, seasonId));
  const waiting = (await waitingActivities(seasonId)).reduce((sum, r) => sum + (fromLocal(r).costPkr ?? 0), 0);
  return { ...totals, totalCostPkr: totals.totalCostPkr + waiting };
}

async function fetchSeasonYield(token: string, seasonId: string): Promise<SeasonYield> {
  if (USE_FAKE_API) {
    await wait(200);
    const mine = fakeActivities.filter((a) => a.seasonId === seasonId);
    const harvests = mine.filter((a) => a.type === 'harvest');
    const total = harvests.reduce((sum, a) => sum + (a.quantity ?? 0), 0);
    return {
      harvests: harvests.length,
      totalQuantity: total,
      quantityUnit: 'kg',
      area: 12,
      areaUnit: 'acre',
      yieldPerArea: harvests.length ? Number((total / 12).toFixed(2)) : null,
      yieldUnit: 'kg/acre',
      totalCostPkr: mine.reduce((sum, a) => sum + (a.costPkr ?? 0), 0),
    };
  }
  const res = await request(`/seasons/${seasonId}/yield`, { headers: authHeaders(token) });
  if (!res.ok) throw errorForStatus(res.status);
  const y = (await res.json()) as ApiYield;
  return {
    harvests: y.harvests,
    totalQuantity: y.total_quantity,
    quantityUnit: y.quantity_unit,
    area: y.area,
    areaUnit: y.area_unit,
    yieldPerArea: y.yield_per_area,
    yieldUnit: y.yield_unit,
    totalCostPkr: y.total_cost_pkr,
  };
}
