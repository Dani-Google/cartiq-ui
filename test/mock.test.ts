import { describe, expect, it } from 'vitest';
import { CartIQClient, settle } from '../src/lib/client';
import { MOCK_ERROR_HEADER, mockFetch } from '../src/lib/mock/server';
import { SKUS } from '../src/lib/mock/catalog';
import { groupFacets } from '../src/lib/facets';
import { sparkline } from '../src/lib/sparkline';

const client = (opts: { currency?: string; headers?: Record<string, string> } = {}) =>
  new CartIQClient({ baseUrl: 'https://serve.cartiq.net', market: 'sg', fetch: mockFetch, ...opts });

describe('mock market', () => {
  it('searches with facet coverage and echoes rejected filters', async () => {
    const r = await client().search({ q: 'wireless headphones', facets: ['form=over-ear', 'color=black', 'bogus=1'] });
    expect(r.hits.length).toBeGreaterThan(0);
    expect(r.hits.every((h) => h.facets.includes('form=over-ear'))).toBe(true);
    expect(r.rejected_filters).toEqual(['color=black', 'bogus=1']);
    expect(r.price_currency).toBe('USD');
    for (const [, frac] of r.facet_coverage) expect(frac).toBeGreaterThan(0);
  });

  it('excludes unpriced items from a price filter', async () => {
    const r = await client().search({ q: 'lumen earbuds', max_price_minor: 1_000_000 });
    expect(r.hits.every((h) => h.price_minor != null)).toBe(true);
  });

  it('converts to the native currency and says so', async () => {
    const r = await client({ currency: 'SGD' }).offers(SKUS[0]!.sku_id);
    expect(r.price_currency).toBe('SGD');
    expect(r.price_conversion).toMatchObject({ from: 'USD', to: 'SGD' });
    expect(r.offers[0]!.price_minor).toBeGreaterThan(27900);
  });

  it('refuses like the API', async () => {
    await expect(client().product('nope')).rejects.toMatchObject({ code: 'not_in_epoch', status: 404 });
    await expect(client().compare([SKUS[0]!.sku_id])).rejects.toMatchObject({ code: 'invalid_argument', status: 400 });
    const r = await settle(client({ headers: { [MOCK_ERROR_HEADER]: 'rate_limited' } }).search({ q: 'x' }));
    expect(r.ok ? null : r.error.retryAfter).toBe(30);
  });

  it('marks a history window with unknown days as such', async () => {
    const short = SKUS.find((s) => s.history_known_days < 30)!;
    const h = await client().priceHistory(short.sku_id, 30);
    expect(h.offers[0]!.coverage).toEqual({ window_days: 30, known_days: short.history_known_days });
    expect(h.offers[0]!.days.at(-1)!.price_minor).toBe(short.offers[0]!.price);
  });

  it('compares with differences and incompletes', async () => {
    const c = await client().compare([SKUS[0]!.sku_id, SKUS[2]!.sku_id, 'missing-id']);
    expect(c.not_in_this_epoch).toEqual(['missing-id']);
    expect(c.comparison.differences).toContain('form');
    expect(c.comparison.rows.every((r) => r.cells.length === 2)).toBe(true);
  });
});

describe('facets and sparkline helpers', () => {
  it('groups facets in coverage order', () => {
    const g = groupFacets([['a=1', 'b=x'], ['a=2']], [['a', 1], ['b', 0.5]]);
    expect(g.map((x) => x.key)).toEqual(['a', 'b']);
    expect(g[0]!.values).toEqual([{ value: '1', count: 1 }, { value: '2', count: 1 }]);
  });

  it('lays a series out inside the box and leaves the unknown start empty', () => {
    const s = sparkline([{ t: 50, value: 10 }, { t: 100, value: 20 }], 100, 50, 0, 100, 0);
    expect(s.points[0]).toMatchObject({ x: 50, y: 50 });
    expect(s.points[1]).toMatchObject({ x: 100, y: 0 });
    expect(s.line.startsWith('M50,50')).toBe(true);
    expect(sparkline([], 100, 50, 0, 1).line).toBe('');
  });
});
