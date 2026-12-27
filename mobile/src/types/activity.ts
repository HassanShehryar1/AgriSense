// Crop work recorded in a season (AG-21 API). Dates are 'YYYY-MM-DD'.
// Values are in the farm's units (seed rate per farm area unit, harvest in farm weight unit).
import type { AreaUnit, WeightUnit } from './farm';

export type ActivityType = 'land_preparation' | 'sowing' | 'irrigation' | 'harvest';
export type WaterSource = 'canal' | 'tubewell' | 'other';
export type Disposition = 'sold' | 'stored' | 'both';

export type Activity = {
  id: string;
  seasonId: string;
  type: ActivityType;
  date: string;
  costPkr: number | null;
  note: string | null;
  seedVariety: string | null;
  seedRate: number | null;
  seedRateUnit: string | null; // e.g. 'kg/acre'
  waterSource: WaterSource | null;
  durationHours: number | null;
  quantity: number | null;
  quantityUnit: string | null; // 'kg' or 'maund'
  moisturePercent: number | null;
  disposition: Disposition | null;
  yieldPerArea: number | null;
  yieldUnit: string | null;
  waiting?: boolean; // still on this phone (AG-39)
};

export type ActivityInput = {
  type: ActivityType;
  date: string;
  costPkr?: number | null;
  note?: string;
  seedVariety?: string;
  seedRate?: number | null;
  waterSource?: WaterSource | null;
  durationHours?: number | null;
  quantity?: number | null;
  moisturePercent?: number | null;
  disposition?: Disposition | null;
  // The units shown on the form. They are saved with the record, because the farm's
  // units can change before a record made offline is sent.
  areaUnit?: AreaUnit;
  weightUnit?: WeightUnit;
};

export type SeasonYield = {
  harvests: number;
  totalQuantity: number;
  quantityUnit: string;
  area: number;
  areaUnit: string;
  yieldPerArea: number | null;
  yieldUnit: string;
  totalCostPkr: number;
};
