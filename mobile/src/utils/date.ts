import type { SeasonType } from '../types/season';

// Dates travel as 'YYYY-MM-DD' strings (no time zone surprises).

const pad = (n: number) => String(n).padStart(2, '0');

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayIso(): string {
  return toIso(new Date());
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_UR = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

export function monthName(month: number, urdu: boolean): string {
  return (urdu ? MONTHS_UR : MONTHS_EN)[month];
}

/** '2026-11-01' -> '1 Nov 2026' (or '1 Nov' without the year). */
export function formatDate(iso: string, urdu = false, withYear = true): string {
  const d = fromIso(iso);
  const base = `${d.getDate()} ${monthName(d.getMonth(), urdu)}`;
  return withYear ? `${base} ${d.getFullYear()}` : base;
}

/** Usual Punjab season dates, used to pre-fill the form. Rabi: Nov-Apr, Kharif: May-Oct. */
export function defaultSeasonDates(type: SeasonType, now = new Date()): { start: string; end: string } {
  const year = now.getFullYear();
  if (type === 'kharif') return { start: `${year}-05-01`, end: `${year}-10-31` };
  const startYear = now.getMonth() >= 6 ? year : year - 1; // from July on, Rabi means the coming one
  return { start: `${startYear}-11-01`, end: `${startYear + 1}-04-30` };
}
