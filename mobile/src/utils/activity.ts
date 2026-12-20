import type { StringKey } from '../i18n/strings';
import type { Activity, ActivityType } from '../types/activity';
import type { AreaUnit } from '../types/farm';
import { formatDate } from './date';

export const ACTIVITY_TITLE_KEYS: Record<ActivityType, StringKey> = {
  land_preparation: 'landPreparation',
  sowing: 'sowing',
  irrigation: 'irrigation',
  harvest: 'harvest',
};

const SOURCE_KEYS: Record<NonNullable<Activity['waterSource']>, StringKey> = {
  canal: 'canal',
  tubewell: 'tubewell',
  other: 'otherSource',
};

export const AREA_UNIT_ONE_KEYS: Record<AreaUnit, StringKey> = {
  acre: 'unitAcreOne',
  kanal: 'unitKanalOne',
  hectare: 'unitHectareOne',
};

/** PKR with thousands separators, e.g. 'PKR 23,000'. Shared money helpers come in AG-34. */
export function formatPkr(amount: number): string {
  const [whole, dec] = amount.toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `PKR ${dec === '00' ? grouped : `${grouped}.${dec}`}`;
}

const num = (n: number) => String(Number(n.toFixed(2)));

/** Timeline line under the title, as in Figma PID6: '8 Nov · Seed 50 kg/acre'. */
export function activityDetail(a: Activity, t: (k: StringKey) => string, urdu: boolean): string {
  const parts = [formatDate(a.date, urdu, false)];
  if (a.type === 'sowing') {
    if (a.seedRate != null) parts.push(`${t('seed')} ${num(a.seedRate)} ${a.seedRateUnit ?? ''}`.trim());
    if (a.seedVariety) parts.push(a.seedVariety);
  }
  if (a.type === 'irrigation') {
    if (a.waterSource) parts.push(t(SOURCE_KEYS[a.waterSource]));
    if (a.durationHours != null) parts.push(`${num(a.durationHours)} ${t('hoursShort')}`);
  }
  if (a.type === 'harvest' && a.quantity != null) {
    parts.push(`${num(a.quantity)} ${a.quantityUnit ?? ''}`.trim());
  }
  if (a.note) parts.push(a.note);
  return parts.join(' · ');
}
