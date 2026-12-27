import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import { offline } from '../storage/offline';
import type { ActiveSeason, Season, SeasonInput, SeasonType } from '../types/season';
import { todayIso } from '../utils/date';

// AG-19: talks to the seasons API from AG-18
// (GET/POST /fields/{id}/seasons, GET/PUT /seasons/{id}).

export class SeasonError extends Error {
  constructor(
    code:
      | 'SESSION_INVALID'
      | 'ACCESS_DENIED'
      | 'NOT_FOUND'
      | 'VALIDATION'
      | 'OVERLAP'
      | 'NETWORK_ERROR'
      | 'SERVER_ERROR'
  ) {
    super(code);
  }
}

type ApiSeason = {
  id: string;
  field_id: string;
  season_type: SeasonType;
  crop: string;
  variety: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new SeasonError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function errorForStatus(status: number): SeasonError {
  if (status === 401) return new SeasonError('SESSION_INVALID');
  if (status === 403) return new SeasonError('ACCESS_DENIED');
  if (status === 404) return new SeasonError('NOT_FOUND');
  if (status === 409) return new SeasonError('OVERLAP');
  if (status === 422) return new SeasonError('VALIDATION');
  return new SeasonError('SERVER_ERROR');
}

function fromApi(s: ApiSeason): Season {
  return {
    id: s.id,
    fieldId: s.field_id,
    seasonType: s.season_type,
    crop: s.crop,
    variety: s.variety,
    startDate: s.start_date,
    endDate: s.end_date,
    isActive: s.is_active,
  };
}

function toBody(input: SeasonInput) {
  return {
    season_type: input.seasonType,
    crop: input.crop.trim(),
    variety: input.variety.trim() || null,
    start_date: input.startDate,
    end_date: input.endDate,
  };
}

// ---------- Fake data (used while EXPO_PUBLIC_USE_FAKE_API is not 'false') ----------
// Same rules as the server: no overlapping seasons on one field.
type FakeSeason = Omit<Season, 'isActive'>;
let fakeSeasons: FakeSeason[] = [
  {
    id: 's1',
    fieldId: 'f1',
    seasonType: 'rabi',
    crop: 'Wheat',
    variety: 'Akbar-2019',
    startDate: '2026-11-01',
    endDate: '2027-04-30',
  },
];
let fakeId = 2;

const withActive = (s: FakeSeason): Season => {
  const today = todayIso();
  return { ...s, isActive: s.startDate <= today && today <= s.endDate };
};

/** Used by the fake fields data to show each field's active season. */
export function fakeActiveSeason(fieldId: string): ActiveSeason | null {
  const s = fakeSeasons.map(withActive).find((x) => x.fieldId === fieldId && x.isActive);
  return s
    ? { id: s.id, seasonType: s.seasonType, crop: s.crop, startDate: s.startDate, endDate: s.endDate }
    : null;
}

// ---------- API ----------

export const listSeasons = (token: string, fieldId: string): Promise<Season[]> =>
  offline.read(`seasons:${fieldId}`, () => fetchSeasons(token, fieldId));

async function fetchSeasons(token: string, fieldId: string): Promise<Season[]> {
  if (USE_FAKE_API) {
    await wait(300);
    return fakeSeasons
      .filter((s) => s.fieldId === fieldId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map(withActive);
  }
  const res = await request(`/fields/${fieldId}/seasons`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) throw errorForStatus(res.status);
  return ((await res.json()) as ApiSeason[]).map(fromApi);
}

export async function createSeason(
  token: string,
  fieldId: string,
  input: SeasonInput
): Promise<Season> {
  if (USE_FAKE_API) {
    await wait(400);
    const clash = fakeSeasons.some(
      (s) => s.fieldId === fieldId && s.startDate <= input.endDate && s.endDate >= input.startDate
    );
    if (clash) throw new SeasonError('OVERLAP');
    const body = toBody(input);
    const created: FakeSeason = {
      id: `s${fakeId++}`,
      fieldId,
      seasonType: body.season_type,
      crop: body.crop,
      variety: body.variety,
      startDate: body.start_date,
      endDate: body.end_date,
    };
    fakeSeasons = [...fakeSeasons, created];
    return withActive(created);
  }
  const res = await request(`/fields/${fieldId}/seasons`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(toBody(input)),
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiSeason);
}

// AG-20 / FM-05: hide the season from the list; its activities and costs are kept.
export async function archiveSeason(token: string, id: string): Promise<void> {
  if (USE_FAKE_API) {
    await wait(400);
    fakeSeasons = fakeSeasons.filter((s) => s.id !== id);
    return;
  }
  const res = await request(`/seasons/${id}/archive`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) throw errorForStatus(res.status);
}
