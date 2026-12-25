/** '' -> null; otherwise the number, or NaN if it is not a valid number */
export function parseNumber(text: string): number | null {
  const clean = text.replace(',', '.').trim();
  return clean === '' ? null : Number(clean);
}

/** The API sends decimals as text ('90.000'); show them as '90' */
export function formatQuantity(value: number | string): string {
  return String(Number(value));
}
