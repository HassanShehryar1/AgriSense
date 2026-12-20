import type { AreaUnit } from './farm';
import type { ActiveSeason } from './season';

// A field of the farm (AG-16 API: /fields).
// `area` is in the farm's unit (`areaUnit`); the server saves it in acres.
export type Field = {
  id: string;
  name: string;
  area: number;
  areaUnit: AreaUnit;
  areaAcres: number;
  activeSeason: ActiveSeason | null; // the season that includes today (AG-19)
};

export type FieldInput = {
  name: string;
  area: number;
};

export const FIELD_NAME_MAX = 80;
export const FIELD_AREA_MAX = 100000;
