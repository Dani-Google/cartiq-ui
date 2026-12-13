import { describe, expect, it, vi } from 'vitest';
import { CartIQClient, buildUrl, settle } from '../src/lib/client';
import { CartIQError, describeError, errorInfo, parseRetryAfter, toCartIQError } from '../src/lib/errors';
import { resolveConfig } from '../src/lib/config';

function respond(status: number, body: unknown, headers: Record<string, string> = {}): typeof fetch {
  return vi.fn(async () =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } }),
  ) as unknown as typeof fetch;
}

describe('buildUrl', () => {
  it('builds the market tool path and repeats list params', () => {
    const url = buildUrl('https://serve.cartiq.net/', 'sg', 'search', {
      q: 'noise cancelling',
      facets: ['form=over-ear', 'connectivity=wireless'],
      in_stock: true,
      max_price_minor: 15000,
      rerank_by: null,
      limit: undefined,
    });
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe('https://serve.cartiq.net/markets/sg/v1/search');
    expect(u.searchParams.get('q')).toBe('noise cancelling');
    expect(u.searchParams.getAll('facets')).toEqual(['form=over-ear', 'connectivity=wireless']);
    expect(u.searchParams.get('in_stock')).toBe('true');
    expect(u.searchParams.get('max_price_minor')).toBe('15000');
    expect(u.searchParams.has('rerank_by')).toBe(false);
    expect(u.searchParams.has('limit')).toBe(false);
  });
});

describe('CartIQClient', () => {
  it('sends the key as a Bearer token and parses JSON', async () => {
    const fetchMock = respond(200, { sku_id: 'x', title: 'T', facets: [], images: [] });
    const client = new CartIQClient({ baseUrl: 'https://serve.cartiq.net', market: 'sg', apiKey: 'k_test', fetch: fetchMock });
    const product = await client.product('x');
    expect(product.title).toBe('T');
    const [url, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://serve.cartiq.net/markets/sg/v1/product?sku_id=x');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer k_test');
  });

  it('adds the configured currency to priced tools only', async () => {
    const fetchMock = respond(200, {});
    const client = new CartIQClient({ baseUrl: 'https://serve.cartiq.net', market: 'sg', currency: 'SGD', fetch: fetchMock });
    await client.offers('x');
    await client.product('x');
    const calls = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls as [string][];
    expect(new URL(calls[0]![0]).searchParams.get('currency')).toBe('SGD');
    expect(new URL(calls[1]![0]).searchParams.has('currency')).toBe(false);
  });

  it('maps a typed refusal to CartIQError with retry-after', async () => {
    const client = new CartIQClient({
      baseUrl: 'https://serve.cartiq.net',
      market: 'sg',
      fetch: respond(429, { code: 'rate_limited', error: 'slow down' }, { 'retry-after': '12', 'x-request-id': 'req-1' }),
    });
    const r = await settle(client.search({ q: 'x' }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.code).toBe('rate_limited');
    expect(r.error.status).toBe(429);
    expect(r.error.retryAfter).toBe(12);
    expect(r.error.requestId).toBe('req-1');
    expect(r.error.retryable).toBe(true);
    expect(describeError(r.error)).toMatch(/12 seconds/);
  });

  it('maps jurisdiction_not_ready to a retryable 503', async () => {
    const client = new CartIQClient({
      baseUrl: 'https://serve.cartiq.net',
      market: 'sg',
      fetch: respond(503, { code: 'jurisdiction_not_ready', error: 'loading' }),
    });
    const err = await client.describe().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CartIQError);
    expect((err as CartIQError).info.status).toBe(503);
    expect((err as CartIQError).info.retry).toBe('backoff');
  });

  it('treats an untyped error body as internal or bad_response', async () => {
    const c500 = new CartIQClient({ baseUrl: 'https://x.example.com', market: 'sg', fetch: respond(502, '<html>bad gateway</html>') });
    await expect(c500.describe()).rejects.toMatchObject({ code: 'internal', status: 502 });
    const c404 = new CartIQClient({ baseUrl: 'https://x.example.com', market: 'sg', fetch: respond(404, 'nope') });
    await expect(c404.describe()).rejects.toMatchObject({ code: 'bad_response', status: 404 });
  });

  it('maps network failures to a local code', async () => {
    const failing = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const client = new CartIQClient({ baseUrl: 'https://x.example.com', market: 'sg', fetch: failing });
    await expect(client.describe()).rejects.toMatchObject({ code: 'network', status: 0 });
  });

  it('rethrows non-API errors from settle', async () => {
    await expect(settle(Promise.reject(new Error('bug')))).rejects.toThrow('bug');
  });
});

describe('errors', () => {
  it('knows every contract code and falls back for unknown ones', () => {
    expect(errorInfo('invalid_argument')).toMatchObject({ status: 400, retry: 'never' });
    expect(errorInfo('not_in_epoch').status).toBe(404);
    expect(errorInfo('capability_unavailable').retry).toBe('after_publication');
    expect(errorInfo('something_new')).toMatchObject({ retry: 'never', status: 502 });
  });

  it('parses retry-after as seconds or an HTTP date', () => {
    expect(parseRetryAfter('30')).toBe(30);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter('soon')).toBeNull();
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(parseRetryAfter('Thu, 01 Jan 2026 00:00:45 GMT', now)).toBe(45);
  });

  it('builds errors from headers and body', () => {
    const e = toCartIQError(400, new Headers(), { code: 'invalid_argument', error: 'compare needs two ids' });
    expect(e.code).toBe('invalid_argument');
    expect(e.message).toBe('compare needs two ids');
    expect(e.retryable).toBe(false);
  });
});

describe('resolveConfig', () => {
  it('defaults to mock mode when no key is set', () => {
    const c = resolveConfig({});
    expect(c).toMatchObject({ mock: true, mockReason: 'no_key', market: 'sg', apiUrl: 'https://serve.cartiq.net', apiKey: null });
  });

  it('uses live mode with a key, and honours CARTIQ_MOCK either way', () => {
    expect(resolveConfig({ CARTIQ_API_KEY: 'k' }).mock).toBe(false);
    expect(resolveConfig({ CARTIQ_API_KEY: 'k', CARTIQ_MOCK: '1' })).toMatchObject({ mock: true, mockReason: 'forced' });
    expect(resolveConfig({ CARTIQ_MOCK: '0' }).mock).toBe(false);
  });

  it('normalises market, url and currency', () => {
    const c = resolveConfig({ CARTIQ_API_KEY: 'k', CARTIQ_MARKET: 'JP', CARTIQ_API_URL: 'https://api.example.com/', CARTIQ_CURRENCY: 'jpy' });
    expect(c).toMatchObject({ market: 'jp', apiUrl: 'https://api.example.com', currency: 'JPY' });
    expect(() => resolveConfig({ CARTIQ_MARKET: '../etc' })).toThrow();
  });
});
