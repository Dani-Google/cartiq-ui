// Prices arrive as integers in minor units (cents, sen, ...) together with an
// ISO 4217 currency code. These helpers never use floating point to hold a
// price; division happens only at the moment of formatting.

const exponentCache = new Map<string, number>();

/** Number of minor-unit digits for a currency: 2 for USD/SGD, 0 for JPY, 3 for KWD. */
export function currencyExponent(currency: string): number {
  const code = currency.toUpperCase();
  const cached = exponentCache.get(code);
  if (cached !== undefined) return cached;
  let digits = 2;
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  } catch {
    // Unknown code: fall back to two digits, the common case.
  }
  exponentCache.set(code, digits);
  return digits;
}

/** Convert minor units to a major-unit number (for display maths only). */
export function minorToMajor(minor: number, currency: string): number {
  return minor / 10 ** currencyExponent(currency);
}

/**
 * Parse a user-entered major-unit amount ("12.50", "1,299") into minor units.
 * Returns `null` for empty or invalid input. Rounds to the nearest minor unit.
 */
export function majorToMinor(input: string | null | undefined, currency: string): number | null {
  if (input == null) return null;
  const cleaned = input.replace(/[\s,]/g, '');
  if (cleaned === '' || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const exp = currencyExponent(currency);
  const [whole = '0', frac = ''] = cleaned.split('.');
  const padded = (frac + '0'.repeat(exp + 1)).slice(0, exp + 1);
  let minor = Number(whole) * 10 ** exp + Number(padded.slice(0, exp) || '0');
  if (Number(padded.slice(exp) || '0') >= 5) minor += 1;
  return Number.isSafeInteger(minor) ? minor : null;
}

/**
 * Format minor units as a localized currency string.
 * `formatMoney(129900, 'SGD')` -> `"S$1,299.00"` (locale `en-SG`).
 */
export function formatMoney(
  minor: number | null | undefined,
  currency: string | null | undefined,
  locale = 'en',
): string {
  if (minor == null || !Number.isFinite(minor)) return '—';
  const code = (currency || '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    // No currency to format against: show the raw minor-unit integer honestly.
    return `${minor.toLocaleString(locale)} (minor units)`;
  }
  const exp = currencyExponent(code);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: exp,
      maximumFractionDigits: exp,
    }).format(minor / 10 ** exp);
  } catch {
    return `${code} ${(minor / 10 ** exp).toFixed(exp)}`;
  }
}

/** "verified 3 h ago"-style age from a number of seconds. */
export function formatAge(secs: number | null | undefined): string {
  if (secs == null || !Number.isFinite(secs) || secs < 0) return 'unknown';
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** 0.734 -> "73%". */
export function formatPercent(fraction: number): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
}
