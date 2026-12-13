import { describe, expect, it } from 'vitest';
import { currencyExponent, formatAge, formatMoney, formatPercent, majorToMinor, minorToMajor } from '../src/lib/money';

describe('currencyExponent', () => {
  it('knows two-, zero- and three-digit currencies', () => {
    expect(currencyExponent('USD')).toBe(2);
    expect(currencyExponent('sgd')).toBe(2);
    expect(currencyExponent('JPY')).toBe(0);
    expect(currencyExponent('KWD')).toBe(3);
  });
});

describe('formatMoney', () => {
  it('formats minor units in the currency’s own precision', () => {
    expect(formatMoney(129900, 'USD', 'en-US')).toBe('$1,299.00');
    expect(formatMoney(5, 'USD', 'en-US')).toBe('$0.05');
    expect(formatMoney(1299, 'JPY', 'en-US')).toBe('¥1,299');
    expect(formatMoney(1500, 'KWD', 'en-US')).toMatch(/1\.500/);
  });

  it('formats SGD with its symbol', () => {
    expect(formatMoney(4990, 'SGD', 'en-SG')).toBe('$49.90');
    expect(formatMoney(4990, 'SGD', 'en-US')).toMatch(/^SGD\s49\.90$/);
  });

  it('never invents a price', () => {
    expect(formatMoney(null, 'USD')).toBe('—');
    expect(formatMoney(undefined, 'USD')).toBe('—');
    expect(formatMoney(Number.NaN, 'USD')).toBe('—');
  });

  it('shows raw minor units when the currency is missing or malformed', () => {
    expect(formatMoney(1234, null, 'en-US')).toBe('1,234 (minor units)');
    expect(formatMoney(1234, 'dollars', 'en-US')).toBe('1,234 (minor units)');
  });

  it('handles zero and negatives', () => {
    expect(formatMoney(0, 'USD', 'en-US')).toBe('$0.00');
    expect(formatMoney(-250, 'USD', 'en-US')).toBe('-$2.50');
  });
});

describe('majorToMinor / minorToMajor', () => {
  it('parses user input into exact minor units', () => {
    expect(majorToMinor('150', 'USD')).toBe(15000);
    expect(majorToMinor('149.99', 'USD')).toBe(14999);
    expect(majorToMinor('1,299.5', 'USD')).toBe(129950);
    expect(majorToMinor(' 0.1 ', 'USD')).toBe(10);
    expect(majorToMinor('1299', 'JPY')).toBe(1299);
  });

  it('rounds past the currency’s precision instead of truncating', () => {
    expect(majorToMinor('12.345', 'USD')).toBe(1235);
    expect(majorToMinor('12.344', 'USD')).toBe(1234);
    expect(majorToMinor('99.5', 'JPY')).toBe(100);
  });

  it('avoids floating-point drift', () => {
    // 0.29 * 100 === 28.999999999999996 in floating point.
    expect(majorToMinor('0.29', 'USD')).toBe(29);
    expect(majorToMinor('1.005', 'USD')).toBe(101);
  });

  it('rejects anything that is not a plain amount', () => {
    for (const bad of ['', '  ', 'abc', '-5', '1e3', '1.2.3', null, undefined]) {
      expect(majorToMinor(bad as string | null | undefined, 'USD')).toBeNull();
    }
  });

  it('converts back for display maths', () => {
    expect(minorToMajor(14999, 'USD')).toBe(149.99);
    expect(minorToMajor(1299, 'JPY')).toBe(1299);
  });
});

describe('formatAge / formatPercent', () => {
  it('formats verification ages', () => {
    expect(formatAge(5)).toBe('just now');
    expect(formatAge(600)).toBe('10 min ago');
    expect(formatAge(7_200)).toBe('2 h ago');
    expect(formatAge(3 * 86_400)).toBe('3 d ago');
    expect(formatAge(null)).toBe('unknown');
  });

  it('clamps fractions', () => {
    expect(formatPercent(0.734)).toBe('73%');
    expect(formatPercent(1.2)).toBe('100%');
    expect(formatPercent(Number.NaN)).toBe('—');
  });
});
