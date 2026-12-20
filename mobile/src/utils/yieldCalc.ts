// AG-23: yield per area, worked out on the phone while the user types (PID8).
// The server works out the same thing when the harvest is saved (AG-21,
// backend/app/services/activities.py), so both always agree.
// No imports here, so the tests can run with plain Node (see tests/).

/** Text from a number box -> number. '' gives null; bad text gives NaN. Accepts '12,5'. */
export function parseDecimal(text: string): number | null {
  const clean = text.replace(',', '.').trim();
  if (clean === '') return null;
  return /^\d*\.?\d+$|^\d+\.$/.test(clean) ? Number(clean) : NaN;
}

/**
 * Harvest per unit of area, rounded to 2 decimals (same rounding as the server).
 * quantity: in the farm's weight unit (kg or maund)
 * area: the field's area in the farm's area unit (acre, kanal or hectare)
 * Returns null when it cannot be worked out yet.
 */
export function yieldPerArea(quantity: number | null, area: number): number | null {
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) return null;
  if (!Number.isFinite(area) || area <= 0) return null;
  return round2(quantity / area);
}

/**
 * Rounds to 2 decimals, half up, like the server's Decimal ROUND_HALF_UP.
 * (Plain Math.round(x * 100) gets 1.005 wrong: 1.005 * 100 is 100.49999...)
 */
export function round2(value: number): number {
  // toFixed(10) avoids '1e-7' style text, which would break the 'e2' shift
  return Math.round(Number(`${value.toFixed(10)}e2`)) / 100;
}

/** Adds up harvests (all in the same unit). */
export function totalHarvest(quantities: (number | null)[]): number {
  return round2(quantities.reduce<number>((sum, q) => sum + (q ?? 0), 0));
}
