// A small, dependency-free client for the CartIQ market API.
//
// Every tool is `GET {baseUrl}/markets/{market}/v1/{tool}`. This module is meant
// to run on the server only: it carries the API key.

import { CartIQError, toCartIQError } from './errors';
import type {
  Alternatives,
  BrowseResponse,
  Compare,
  Describe,
  Offers,
  PriceHistory,
  Product,
  SearchResponse,
} from './types';

export type ParamValue = string | number | boolean | string[] | null | undefined;
export type Params = Record<string, ParamValue>;

export interface ClientOptions {
  baseUrl: string;
  market: string;
  apiKey?: string | null;
  /** Ask for prices in this currency (the market's native one); omit for the reference currency. */
  currency?: string | null;
  /** Injected fetch, used by mock mode and tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Extra headers sent with every call (mock mode uses one to simulate refusals). */
  headers?: Record<string, string>;
}

export interface SearchParams {
  q: string;
  max_price_minor?: number | null;
  in_stock?: boolean | null;
  facets?: string[];
  filters?: string[];
  rerank_by?: string | null;
  limit?: number | null;
}

/** Build the request URL for a tool. List values repeat the parameter (`?facets=a&facets=b`). */
export function buildUrl(baseUrl: string, market: string, tool: string, params: Params = {}): string {
  const base = baseUrl.replace(/\/+$/, '');
  const url = new URL(`${base}/markets/${encodeURIComponent(market)}/v1/${encodeURIComponent(tool)}`);
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    if (Array.isArray(value)) {
      for (const item of value) if (item !== '') url.searchParams.append(key, item);
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export class CartIQClient {
  readonly market: string;
  private readonly opts: ClientOptions;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: ClientOptions) {
    this.opts = opts;
    this.market = opts.market;
    this.fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
  }

  /** Call any tool by name and parse its JSON answer. Throws CartIQError on refusal. */
  async call<T>(tool: string, params: Params = {}): Promise<T> {
    const url = buildUrl(this.opts.baseUrl, this.opts.market, tool, params);
    const headers: Record<string, string> = { accept: 'application/json', ...this.opts.headers };
    if (this.opts.apiKey) headers.authorization = `Bearer ${this.opts.apiKey}`;

    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        headers,
        signal: AbortSignal.timeout(this.opts.timeoutMs ?? 15_000),
      });
    } catch (cause) {
      const timedOut = cause instanceof Error && cause.name === 'TimeoutError';
      throw new CartIQError({
        code: timedOut ? 'timeout' : 'network',
        message: timedOut ? 'The API did not answer in time.' : 'The API could not be reached.',
        status: 0,
      });
    }

    let body: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }
    if (!res.ok) throw toCartIQError(res.status, res.headers, body);
    if (body === null || typeof body !== 'object') {
      throw new CartIQError({ code: 'bad_response', message: 'The API answered with a body that is not JSON.', status: res.status });
    }
    return body as T;
  }

  private get currencyParam(): Params {
    return this.opts.currency ? { currency: this.opts.currency } : {};
  }

  search(p: SearchParams): Promise<SearchResponse> {
    return this.call('search', {
      q: p.q,
      max_price_minor: p.max_price_minor,
      in_stock: p.in_stock ? true : undefined,
      facets: p.facets,
      filters: p.filters,
      rerank_by: p.rerank_by,
      limit: p.limit,
      ...this.currencyParam,
    });
  }

  browse(tag: string, opts: { in_stock?: boolean; limit?: number } = {}): Promise<BrowseResponse> {
    return this.call('browse', { tag, in_stock: opts.in_stock ? true : undefined, limit: opts.limit, ...this.currencyParam });
  }

  product(skuId: string): Promise<Product> {
    return this.call('product', { sku_id: skuId });
  }

  offers(skuId: string): Promise<Offers> {
    return this.call('offers', { sku_id: skuId, ...this.currencyParam });
  }

  priceHistory(skuId: string, days = 30): Promise<PriceHistory> {
    return this.call('price_history', { sku_id: skuId, days, ...this.currencyParam });
  }

  alternatives(skuId: string, limit = 8): Promise<Alternatives> {
    return this.call('alternatives', { sku_id: skuId, limit, ...this.currencyParam });
  }

  compare(skuIds: string[]): Promise<Compare> {
    return this.call('compare', { sku_ids: skuIds });
  }

  describe(): Promise<Describe> {
    return this.call('describe');
  }
}

/** Run a call and capture a refusal as a value, so a page can render around it. */
export async function settle<T>(p: Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: CartIQError }> {
  try {
    return { ok: true, data: await p };
  } catch (e) {
    if (e instanceof CartIQError) return { ok: false, error: e };
    throw e;
  }
}
