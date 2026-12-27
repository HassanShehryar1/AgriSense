import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import { offline } from '../storage/offline';
import { DEFAULT_FARM_PROFILE } from '../types/farm';
import type { AreaUnit, FarmProfile, MilkUnit, WeightUnit } from '../types/farm';

export class FarmError extends Error {
  constructor(
    code:
      | 'SESSION_INVALID'
      | 'ACCESS_DENIED'
      | 'NOT_FOUND'
      | 'VALIDATION'
      | 'NETWORK_ERROR'
      | 'SERVER_ERROR'
  ) {
    super(code);
  }
}

// Shape returned by the backend (proposed: GET/PUT /farms/me)
type ApiFarm = {
  id: string;
  name: string;
  district: string | null;
  tehsil: string | null;
  village: string | null;
  area_unit: AreaUnit;
  milk_unit: MilkUnit;
  weight_unit: WeightUnit;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new FarmError('NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function errorForStatus(status: number): FarmError {
  if (status === 401) return new FarmError('SESSION_INVALID');
  if (status === 403) return new FarmError('ACCESS_DENIED');
  if (status === 404) return new FarmError('NOT_FOUND');
  if (status === 422) return new FarmError('VALIDATION');
  return new FarmError('SERVER_ERROR');
}

function fromApi(farm: ApiFarm): FarmProfile {
  return {
    name: farm.name,
    district: farm.district ?? '',
    tehsil: farm.tehsil ?? '',
    village: farm.village ?? '',
    areaUnit: farm.area_unit,
    milkUnit: farm.milk_unit,
    weightUnit: farm.weight_unit,
  };
}

// Fake data used while the real endpoint is not available (see src/config.ts)
let fakeFarm: FarmProfile = {
  ...DEFAULT_FARM_PROFILE,
  name: 'Demo Farm',
  district: 'Lahore',
};

export const getFarm = (token: string): Promise<FarmProfile> =>
  offline.read('farm', () => fetchFarm(token));

async function fetchFarm(token: string): Promise<FarmProfile> {
  if (USE_FAKE_API) {
    await wait(400);
    return { ...fakeFarm };
  }

  const res = await request('/farms/me', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiFarm);
}

export async function saveFarm(token: string, profile: FarmProfile): Promise<FarmProfile> {
  if (USE_FAKE_API) {
    await wait(500);
    fakeFarm = { ...profile };
    return { ...fakeFarm };
  }

  const res = await request('/farms/me', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      name: profile.name,
      district: profile.district.trim() || null,
      tehsil: profile.tehsil.trim() || null,
      village: profile.village.trim() || null,
      area_unit: profile.areaUnit,
      milk_unit: profile.milkUnit,
      weight_unit: profile.weightUnit,
    }),
  });
  if (!res.ok) throw errorForStatus(res.status);
  return fromApi((await res.json()) as ApiFarm);
}