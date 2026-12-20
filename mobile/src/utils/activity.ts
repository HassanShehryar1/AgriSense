import type { StringKey } from '../i18n/strings';
import type { Activity, ActivityType } from '../types/activity';
import type { AreaUnit, WeightUnit } from '../types/farm';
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

export const WEIGHT_UNIT_KEYS: Record<WeightUnit, StringKey> = {
  kg: 'unitKg',
  maund: 'unitMaund',
};

const DISPOSITION_KEYS: Record<NonNullable<Activity['disposition']>, StringKey> = {
  sold: 'sold',
  stored: 'stored',
  both: 'both',
};

/** 'kg/acre' from the API -> translated, e.g. 'من/ایکڑ' in Urdu. */
export function unitLabel(apiUnit: string | null, t: (k: StringKey) => string): string {
  if (!apiUnit) return '';
  const words: Record<string, StringKey> = {
    kg: 'unitKg',
    maund: 'unitMaund',
    acre: 'unitAcreOne',
    kanal: 'unitKanalOne',
    hectare: 'unitHectareOne',
  };
  return apiUnit
    .split('/')
    .map((w) => (words[w] ? t(words[w]) : w))
    .join('/');
}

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
    if (a.seedRate != null) parts.push(`${t('seed')} ${num(a.seedRate)} ${unitLabel(a.seedRateUnit, t)}`.trim());
    if (a.seedVariety) parts.push(a.seedVariety);
  }
  if (a.type === 'irrigation') {
    if (a.waterSource) parts.push(t(SOURCE_KEYS[a.waterSource]));
    if (a.durationHours != null) parts.push(`${num(a.durationHours)} ${t('hoursShort')}`);
  }
  if (a.type === 'harvest') {
    if (a.quantity != null) parts.push(`${num(a.quantity)} ${unitLabel(a.quantityUnit, t)}`.trim());
    if (a.yieldPerArea != null) parts.push(`${num(a.yieldPerArea)} ${unitLabel(a.yieldUnit, t)}`.trim());
    if (a.disposition) parts.push(t(DISPOSITION_KEYS[a.disposition]));
  }
  if (a.note) parts.push(a.note);
  return parts.join(' · ');
}
