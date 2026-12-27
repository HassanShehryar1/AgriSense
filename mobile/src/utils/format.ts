type Lang = 'en' | 'ur';

// South Asian digit grouping used in Pakistan: 1,50,000 (lakh) and 12,34,567 (ten lakh).
export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '';
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole, fraction] = fixed.split('.');
  const grouped =
    whole.length <= 3
      ? whole
      : `${whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${whole.slice(-3)}`;
  const negative = value < 0 && Number(fixed) !== 0;
  return `${negative ? '-' : ''}${grouped}${fraction !== undefined ? `.${fraction}` : ''}`;
}

// "Rs 1,500" in English, "1,500 <word>" in Urdu. Whole rupees show no decimals.
export function formatRupees(amount: number, lang: Lang, rsWord: string): string {
  const n = formatNumber(amount, Number.isInteger(amount) ? 0 : 2);
  if (n === '') return '';
  return lang === 'ur' ? `${n} ${rsWord}` : `${rsWord} ${n}`;
}

// "12.5 kg", "12 kg": rounds to at most maxDecimals and drops needless zeros.
export function formatQuantity(value: number, unitLabel: string, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Number(value.toFixed(maxDecimals));
  const decimals = Number.isInteger(rounded) ? 0 : (String(rounded).split('.')[1] ?? '').length;
  return `${formatNumber(rounded, decimals)} ${unitLabel}`;
}