import type { StringKey } from '../i18n/strings';
import type { AreaUnit } from '../types/farm';

// Display only. Converting between units is done by the server (AG-16);
// shared rupee/unit formatting helpers come in AG-34.
export const AREA_UNIT_KEYS: Record<AreaUnit, StringKey> = {
  acre: 'unitAcre',
  kanal: 'unitKanal',
  hectare: 'unitHectare',
};

export function formatArea(value: number): string {
  return String(Number(value.toFixed(2)));
}
