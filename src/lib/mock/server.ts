// An in-process stand-in for the CartIQ market API, used when mock mode is on.
// It is a `fetch` implementation, so the real client, URL building and error
// parsing all run unchanged. Answers follow the OpenAPI response schemas.

import type {
  Alternative,
  Alternatives,
  BrowseResponse,
  Compare,
  CompareRow,
  Describe,
  FacetCoverage,
  Hit,
  OfferHistory,
  Offers,
  PriceConversion,
  PriceHistory,
  Product,
  Quote,
  SearchResponse,
} from '../types';
import {
  CATEGORIES,
  EPOCH,
  FACETS,
  FACET_BY_KEY,
  FX_AS_OF,
  FX_VERSION,
  NATIVE_CURRENCY,
  RATE_TO_REFERENCE,
  REFERENCE_CURRENCY,
  SKUS,
  SKU_BY_ID,
  categoryImage,
  representativeOffer,
  type MockSku,
} from './catalog';

/** Request header that asks the mock to answer with a given refusal code. */
export const MOCK_ERROR_HEADER = 'x-cartiq-mock-error';

/** Status each simulated refusal is sent with, as in the API contract. */
const REFUSAL_STATUS: Record<string, number> = {
  invalid_argument: 400,
  unknown_parameter: 400,
  repeated_parameter: 400,
  unknown_category: 400,
  unknown_tool: 404,
  not_in_epoch: 404,
  capability_unavailable: 503,
  jurisdiction_not_configured: 404,
  jurisdiction_not_ready: 503,
  draining: 503,
  missing_key: 401,
  invalid_key: 401,
  rate_limited: 429,
  quota_exhausted: 429,
  quota_unavailable: 503,
  timeout: 504,
  unavailable: 503,
  internal: 500,
};

class Refusal extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'x-request-id': `mock-${Math.random().toString(36).slice(2, 10)}`,
      'x-ratelimit-limit': '600',
      'x-ratelimit-remaining': '599',
      ...headers,
    },
  });
}

function refuse(r: Refusal): Response {
  return json(REFUSAL_STATUS[r.code] ?? 400, { code: r.code, error: r.message }, r.headers);
}

// ---------------------------------------------------------------- currency

interface Money {
  currency: string;
  conversion: PriceConversion | null;
  convert: (refMinor: number) => number;
}

function money(params: URLSearchParams): Money {
  const asked = params.get('currency')?.toUpperCase();
  if (!asked || asked === REFERENCE_CURRENCY) {
    return { currency: REFERENCE_CURRENCY, conversion: null, convert: (m) => m };
  }
  if (asked === NATIVE_CURRENCY) {
    return {
      currency: NATIVE_CURRENCY,
      conversion: { from: REFERENCE_CURRENCY, to: NATIVE_CURRENCY, rate_to_reference: RATE_TO_REFERENCE, fx_version: FX_VERSION, fx_as_of: FX_AS_OF },
      convert: (m) => Math.round(m / RATE_TO_REFERENCE),
    };
  }
  throw new Refusal('invalid_argument', `currency must be ${REFERENCE_CURRENCY} or ${NATIVE_CURRENCY} in this market; got ${asked}.`);
}

// ---------------------------------------------------------------- params

function int(params: URLSearchParams, name: string, min: number, max: number, dflt?: number): number | undefined {
  const raw = params.get(name);
  if (raw == null || raw === '') return dflt;
  if (!/^-?\d+$/.test(raw)) throw new Refusal('invalid_argument', `${name} must be an integer.`);
  const n = Number(raw);
  if (n < min || n > max) throw new Refusal('invalid_argument', `${name} must be between ${min} and ${max}.`);
  return n;
}

function bool(params: URLSearchParams, name: string): boolean {
  const raw = params.get(name);
  if (raw == null) return false;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Refusal('invalid_argument', `${name} must be true or false.`);
}

function list(params: URLSearchParams, name: string): string[] {
  return params.getAll(name).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean);
}

function sku(params: URLSearchParams): MockSku {
  const id = params.get('sku_id');
  if (!id) throw new Refusal('invalid_argument', 'sku_id is required.');
  if (id.length > 128) throw new Refusal('invalid_argument', 'sku_id is longer than 128 characters.');
  const found = SKU_BY_ID.get(id);
  if (!found) throw new Refusal('not_in_epoch', `SKU ${id} is not in the epoch this market is serving.`);
  return found;
}

function allow(params: URLSearchParams, names: string[]): void {
  for (const key of new Set(params.keys())) {
    if (!names.includes(key)) {
      throw new Refusal('unknown_parameter', `Unknown parameter ${key}; this tool accepts: ${names.join(', ')}.`);
    }
  }
}

// ---------------------------------------------------------------- shaping

function hit(s: MockSku, m: Money, score: number): Hit {
  const offer = representativeOffer(s);
  return {
    sku_id: s.sku_id,
    title: s.title,
    score: Math.round(score * 1000) / 1000,
    facets: s.facets,
    brand: s.brand,
    category: s.category,
    image: categoryImage(s.category),
    in_stock: offer ? offer.in_stock : null,
    price_minor: offer?.price != null ? m.convert(offer.price) : null,
    price_age_secs: offer?.price != null ? offer.verified_secs_ago : null,
  };
}

function coverage(skus: MockSku[]): FacetCoverage[] {
  if (skus.length === 0) return [];
  const counts = new Map<string, number>();
  for (const s of skus) {
    for (const key of new Set(s.facets.map((f) => f.split('=')[0] ?? ''))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([k, n]): FacetCoverage => [k, Math.round((n / skus.length) * 1000) / 1000])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function terms(q: string): string[] {
  return q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1);
}

function score(s: MockSku, qs: string[]): number {
  const hay = `${s.title} ${s.brand ?? ''} ${s.category.replace(/-/g, ' ')} ${s.facets.join(' ')}`.toLowerCase();
  let matched = 0;
  for (const t of qs) {
    const stem = t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t;
    if (hay.includes(stem)) matched += 1;
  }
  return qs.length === 0 ? 0 : (matched / qs.length) * (0.6 + 0.4 * s.catalog_legitimacy);
}

const FILTERABLE = ['price_minor', 'merchant_count', 'catalog_legitimacy'];
const SORTABLE = ['price_minor', 'merchant_count', 'catalog_legitimacy'];

function filterValue(s: MockSku, field: string, m: Money): number | null {
  if (field === 'price_minor') {
    const p = representativeOffer(s)?.price;
    return p == null ? null : m.convert(p);
  }
  if (field === 'merchant_count') return s.merchant_count;
  if (field === 'catalog_legitimacy') return s.catalog_legitimacy;
  return null;
}

// ---------------------------------------------------------------- tools

function search(p: URLSearchParams): SearchResponse {
  allow(p, ['q', 'region', 'max_price_minor', 'in_stock', 'max_price_age_secs', 'facets', 'filters', 'rerank_by', 'limit', 'currency']);
  const q = p.get('q');
  if (!q || !q.trim()) throw new Refusal('invalid_argument', 'q is required.');
  if (q.length > 512) throw new Refusal('invalid_argument', 'q is longer than 512 characters.');
  if (q.trim().split(/\s+/).length > 48) throw new Refusal('invalid_argument', 'q has more than 48 terms.');
  const m = money(p);
  const limit = int(p, 'limit', 1, 100, 10) ?? 10;
  const maxPrice = int(p, 'max_price_minor', 0, 2_147_483_647);
  const maxAge = int(p, 'max_price_age_secs', 0, 4_294_967_295);
  const inStock = bool(p, 'in_stock');

  const rejected: string[] = [];
  const facetFilters: [string, string][] = [];
  for (const f of list(p, 'facets')) {
    const [key = '', value = ''] = f.split('=');
    const def = FACET_BY_KEY.get(key);
    if (!def || def.role !== 'Hard' || !def.values.includes(value)) rejected.push(f);
    else facetFilters.push([key, value]);
  }
  const rangeFilters: [string, string, number][] = [];
  for (const f of list(p, 'filters')) {
    const match = /^\s*([a-z_]+)\s*(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)\s*$/.exec(f);
    if (!match || !FILTERABLE.includes(match[1] ?? '')) rejected.push(f);
    else rangeFilters.push([match[1] ?? '', match[2] ?? '', Number(match[3])]);
  }
  let rerank = p.get('rerank_by');
  if (rerank && !SORTABLE.includes(rerank.replace(/^-/, ''))) {
    rejected.push(rerank);
    rerank = null;
  }

  const qs = terms(q);
  const matched = SKUS.map((s) => ({ s, score: score(s, qs) })).filter((x) => x.score > 0);
  const examined = matched.length;
  const admitted = matched.filter(({ s }) => {
    const offer = representativeOffer(s);
    for (const [k, v] of facetFilters) if (!s.facets.includes(`${k}=${v}`)) return false;
    if (inStock && !offer?.in_stock) return false;
    if (maxPrice != null) {
      // An item with no verified price is excluded from a price filter, not admitted.
      if (offer?.price == null || m.convert(offer.price) > maxPrice) return false;
    }
    if (maxAge != null && (offer?.price == null || offer.verified_secs_ago > maxAge)) return false;
    for (const [field, op, value] of rangeFilters) {
      const v = filterValue(s, field, m);
      if (v == null) return false;
      if (op === '>=' && !(v >= value)) return false;
      if (op === '<=' && !(v <= value)) return false;
      if (op === '>' && !(v > value)) return false;
      if (op === '<' && !(v < value)) return false;
      if (op === '=' && v !== value) return false;
    }
    return true;
  });
  admitted.sort((a, b) => b.score - a.score || a.s.sku_id.localeCompare(b.s.sku_id));
  if (rerank) {
    const desc = rerank.startsWith('-');
    const field = rerank.replace(/^-/, '');
    admitted.sort((a, b) => {
      const va = filterValue(a.s, field, m) ?? (desc ? -Infinity : Infinity);
      const vb = filterValue(b.s, field, m) ?? (desc ? -Infinity : Infinity);
      return desc ? vb - va : va - vb;
    });
  }
  return {
    hits: admitted.slice(0, limit).map(({ s, score: sc }) => hit(s, m, sc)),
    total: matched.length,
    examined,
    facet_coverage: coverage(admitted.map((x) => x.s)),
    exhaustive: true,
    rejected_filters: rejected,
    price_currency: m.currency,
    price_conversion: m.conversion,
  };
}

function browse(p: URLSearchParams): BrowseResponse {
  allow(p, ['tag', 'in_stock', 'max_price_minor', 'limit', 'currency']);
  const tag = p.get('tag');
  if (!tag) throw new Refusal('invalid_argument', 'tag is required.');
  const m = money(p);
  const limit = int(p, 'limit', 1, 50, 20) ?? 20;
  const inStock = bool(p, 'in_stock');
  const [kind, rest = ''] = tag.split(/:(.*)/s);
  let pool: MockSku[];
  if (kind === 'category') {
    if (!CATEGORIES.some((c) => c.slug === rest)) throw new Refusal('unknown_category', `${rest} is not a category leaf in this market.`);
    pool = SKUS.filter((s) => s.category === rest);
  } else if (kind === 'facet') {
    pool = SKUS.filter((s) => s.facets.includes(rest));
  } else if (kind === 'brand') {
    pool = SKUS.filter((s) => (s.brand ?? '').toLowerCase() === rest.toLowerCase());
  } else {
    throw new Refusal('invalid_argument', 'tag must be category:<slug>, facet:<key>=<value> or brand:<name>.');
  }
  const total = pool.length;
  const hits = pool
    .filter((s) => !inStock || representativeOffer(s)?.in_stock)
    .sort((a, b) => b.catalog_legitimacy - a.catalog_legitimacy || a.sku_id.localeCompare(b.sku_id))
    .slice(0, limit)
    .map((s) => hit(s, m, s.catalog_legitimacy));
  return { tag, hits, total, price_currency: m.currency, price_conversion: m.conversion, epoch: EPOCH };
}

function product(p: URLSearchParams): Product {
  allow(p, ['sku_id']);
  const s = sku(p);
  const offer = representativeOffer(s);
  const image = categoryImage(s.category);
  return {
    sku_id: s.sku_id,
    title: s.title,
    brand: s.brand,
    category: s.category,
    epoch: EPOCH,
    facets: s.facets,
    gtin: s.gtin,
    images: image ? [image] : [],
    merchant: offer?.merchant ?? null,
    url: offer ? `https://${offer.merchant}/p/${s.sku_id}` : null,
  };
}

function offers(p: URLSearchParams): Offers {
  allow(p, ['sku_id', 'currency']);
  const s = sku(p);
  const m = money(p);
  const quoted: Quote[] = s.offers
    .filter((o) => o.price != null)
    .map((o) => ({
      price_minor: m.convert(o.price ?? 0),
      shipping_minor: m.convert(o.shipping),
      delivered_minor: m.convert((o.price ?? 0) + o.shipping),
      in_stock: o.in_stock,
      verified_secs_ago: o.verified_secs_ago,
      merchant: o.merchant,
      url: `https://${o.merchant}/p/${s.sku_id}`,
    }));
  const cheapest = quoted.length ? Math.min(...quoted.map((q) => q.price_minor)) : null;
  return {
    sku_id: s.sku_id,
    price_currency: m.currency,
    price_conversion: m.conversion,
    offers: quoted,
    unquoted: s.offers.length - quoted.length,
    cheapest,
    epoch: EPOCH,
    note: 'Mock data: several offers per SKU are shown for illustration. The live API publishes one representative offer per SKU per epoch.',
  };
}

/** Deterministic pseudo-random sequence from a string seed (mulberry32). */
function rng(seed: string): () => number {
  let h = 1779033703;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function priceHistory(p: URLSearchParams, now = Date.now()): PriceHistory {
  allow(p, ['sku_id', 'days', 'currency']);
  const s = sku(p);
  const m = money(p);
  const days = int(p, 'days', 1, 90, 30) ?? 30;
  const today = Math.floor(now / 1000 / 86_400) * 86_400;
  const from = today - (days - 1) * 86_400;
  const series: OfferHistory[] = s.offers
    .map((o, idx): OfferHistory | null => {
      if (o.price == null) return null;
      const rand = rng(`${s.sku_id}:${idx}`);
      const known = Math.min(days, s.history_known_days);
      // Walk backwards from today's price so the last point matches the offer.
      const prices: number[] = [];
      let price = o.price;
      for (let i = 0; i < known; i++) {
        prices.unshift(price);
        const r = rand();
        if (r < 0.12) price = Math.round(price * (1.04 + rand() * 0.08)); // a sale ended
        else if (r < 0.2) price = Math.round(price * (0.95 - rand() * 0.04));
      }
      const firstDay = today - (known - 1) * 86_400;
      const out = prices.map((pr, i) => {
        const day = firstDay + i * 86_400;
        return { day, price_minor: m.convert(pr), in_stock: i === prices.length - 1 ? o.in_stock : rand() > 0.08, observed_at: day + 3_600 + Math.floor(rand() * 40_000) };
      });
      const vals = out.map((d) => d.price_minor);
      return {
        offer: (s.sku_id.slice(0, 15) + idx.toString(16)).padEnd(16, '0'),
        days: out,
        observations: out.length + Math.floor(rand() * out.length),
        coverage: { window_days: days, known_days: out.length },
        highest_minor: vals.length ? Math.max(...vals) : null,
        lowest_minor: vals.length ? Math.min(...vals) : null,
      };
    })
    .filter((x): x is OfferHistory => x !== null);
  return {
    sku_id: s.sku_id,
    price_currency: m.currency,
    price_conversion: m.conversion,
    window: { from, to: today + 86_399, days },
    offers: series,
    offers_not_read: 0,
    epoch: EPOCH,
  };
}

function alternatives(p: URLSearchParams): Alternatives {
  allow(p, ['sku_id', 'limit', 'currency']);
  const s = sku(p);
  const m = money(p);
  const limit = int(p, 'limit', 1, 200, 20) ?? 20;
  if (s.no_competitive_set) {
    return {
      sku_id: s.sku_id,
      price_currency: m.currency,
      price_conversion: m.conversion,
      alternatives: [],
      reason: 'Too few merchants carry this product for its competitive set to be determined.',
      epoch: EPOCH,
    };
  }
  const alts: Alternative[] = SKUS.filter((o) => o.category === s.category && o.sku_id !== s.sku_id && !o.no_competitive_set)
    .sort((a, b) => b.catalog_legitimacy - a.catalog_legitimacy)
    .slice(0, limit)
    .map((o) => {
      const offer = representativeOffer(o);
      return {
        sku_id: o.sku_id,
        title: o.title,
        brand: o.brand,
        image: categoryImage(o.category),
        merchant_count: o.merchant_count,
        catalog_legitimacy: o.catalog_legitimacy,
        in_stock: offer?.in_stock ?? null,
        price_minor: offer?.price != null ? m.convert(offer.price) : null,
        verified_secs_ago: offer?.price != null ? offer.verified_secs_ago : null,
      };
    });
  return { sku_id: s.sku_id, price_currency: m.currency, price_conversion: m.conversion, alternatives: alts, reason: null, epoch: EPOCH };
}

function compare(p: URLSearchParams): Compare {
  allow(p, ['sku_ids']);
  const ids = [...new Set(list(p, 'sku_ids'))];
  if (ids.length < 2) throw new Refusal('invalid_argument', 'compare needs two or more sku_ids.');
  if (ids.length > 50) throw new Refusal('invalid_argument', 'compare accepts at most 50 sku_ids.');
  const subjects = ids.map((id) => SKU_BY_ID.get(id)).filter((x): x is MockSku => !!x);
  const missingIds = ids.filter((id) => !SKU_BY_ID.has(id));
  const vocabKeys = new Set<string>();
  for (const s of subjects) for (const f of s.facets) vocabKeys.add(f.split('=')[0] ?? '');
  // One row per published facet relevant to these categories, declared or not.
  const relevant = FACETS.filter((f) => vocabKeys.has(f.key) || f.key === 'color');
  const rows: CompareRow[] = relevant.map((def) => {
    const cells = subjects.map((s) => {
      const values = def.values.filter((v) => s.facets.includes(`${def.key}=${v}`));
      const level = def.kind === 'Ordinal' && values.length === 1 ? def.values.indexOf(values[0] ?? '') : null;
      return { values, unaligned: [] as string[], level };
    });
    const answered = cells.filter((c) => c.values.length > 0);
    const differs = answered.length >= 2 && new Set(answered.map((c) => c.values.join('|'))).size > 1;
    const missing = subjects.filter((_, i) => (cells[i]?.values.length ?? 0) === 0).map((s) => s.sku_id);
    return { facet: def.key, kind: def.kind, role: def.role, cells, differs, missing };
  });
  const n = subjects.length || 1;
  return {
    comparison: {
      subjects: subjects.map((s) => ({ sku_id: s.sku_id, title: s.title, brand: s.brand, image: categoryImage(s.category) })),
      rows,
      differences: rows.filter((r) => r.differs).map((r) => r.facet),
      incomplete: rows.filter((r) => r.missing.length > 0 && r.missing.length < subjects.length).map((r) => r.facet),
      undeclared: rows.filter((r) => r.missing.length === subjects.length).map((r) => r.facet),
      facet_coverage: rows.map((r): FacetCoverage => [r.facet, Math.round(((subjects.length - r.missing.length) / n) * 1000) / 1000]),
      unaligned_keys: [],
    },
    not_in_this_epoch: missingIds,
    epoch: EPOCH,
  };
}

export function describe(): Describe {
  const tool = (name: string, description: string, capability: 'search' | 'intelligence', params: Describe['tools'][number]['params']) => ({
    name,
    description,
    capability,
    params,
    input_schema: { type: 'object' },
  });
  const sku = { name: 'sku_id', kind: 'Str' as const, required: true, description: 'the resolved SKU id', max_length: 128 };
  return {
    version: 1,
    filters: [
      ['facets=key=value', 'exact match over a hard facet'],
      ['filters=field OP value', 'range predicate over a filterable column (>=, <=, >, <, =)'],
    ],
    filterable: FILTERABLE,
    sortable: SORTABLE,
    hard_facets: FACETS.filter((f) => f.role === 'Hard').map((f) => f.key),
    soft_facets: FACETS.filter((f) => f.role === 'Soft').map((f) => f.key),
    unavailable: [],
    notes: ['Mock mode: this catalog is a small fixture, not a real market.'],
    tools: [
      tool('search', 'Search the resolved catalog.', 'search', [{ name: 'q', kind: 'Str', required: true, description: 'free text', max_length: 512, max_terms: 48 }]),
      tool('browse', 'Products carrying one tag.', 'search', [{ name: 'tag', kind: 'Str', required: true, description: 'category:<slug>, facet:<key>=<value> or brand:<name>', max_length: 128 }]),
      tool('product', 'One product read by its SKU id.', 'search', [sku]),
      tool('offers', 'Offers for one SKU.', 'search', [sku]),
      tool('price_history', 'A SKU’s dated prices.', 'search', [sku, { name: 'days', kind: 'Int', required: false, description: 'trailing days', default: 30, minimum: 1, maximum: 90 }]),
      tool('compare', 'Align several products on the facet vocabulary.', 'search', [{ name: 'sku_ids', kind: 'StrList', required: true, description: 'two or more SKU ids', minimum: 2, maximum: 50 }]),
      tool('alternatives', 'Products that compete with this one.', 'intelligence', [sku]),
      tool('describe', 'The query grammar.', 'search', []),
    ],
  };
}

const TOOLS: Record<string, (p: URLSearchParams) => unknown> = {
  search,
  browse,
  product,
  offers,
  price_history: (p) => priceHistory(p),
  alternatives,
  compare,
  describe: () => describe(),
};

/** A `fetch` that answers CartIQ market API calls from the fixture catalog. */
export const mockFetch: typeof fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const headers = new Headers(init?.headers);
  try {
    const match = /^\/markets\/([^/]+)\/v1\/([^/]+)$/.exec(url.pathname);
    if (!match) throw new Refusal('unknown_tool', `No tool at ${url.pathname}.`);
    const simulated = headers.get(MOCK_ERROR_HEADER);
    if (simulated) {
      const extra: Record<string, string> = {};
      if (['rate_limited', 'quota_unavailable', 'app_budget_exhausted'].includes(simulated)) extra['retry-after'] = '30';
      throw new Refusal(simulated, `Simulated ${simulated} refusal (mock mode).`, extra);
    }
    const tool = decodeURIComponent(match[2] ?? '');
    const handler = TOOLS[tool];
    if (!handler) throw new Refusal('unknown_tool', `This market does not publish ${tool}; it publishes: ${Object.keys(TOOLS).join(', ')}.`);
    return json(200, handler(url.searchParams));
  } catch (e) {
    if (e instanceof Refusal) return refuse(e);
    return json(500, { code: 'internal', error: 'The mock failed while answering.' });
  }
};

/** Codes a demo may simulate with `?mock_error=` in mock mode. */
export const SIMULATABLE = Object.keys(REFUSAL_STATUS);
