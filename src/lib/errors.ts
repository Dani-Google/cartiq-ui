// Typed refusals. The API answers every refusal as `{"code", "error"}`; the
// `code` is the contract and `error` is prose that may change. This module maps
// codes to what the UI should say and whether retrying makes sense.

import type { ApiErrorBody } from './types';

/** How the API says to react to a code (`x-retry` in the contract). */
export type RetryPolicy = 'never' | 'after_header' | 'backoff' | 'after_publication';

/** Codes produced by this UI itself rather than by the API. */
export type LocalCode = 'network' | 'bad_response';

export interface ErrorInfo {
  /** Short heading for a person. */
  title: string;
  /** What to do next. */
  hint: string;
  retry: RetryPolicy;
  /** HTTP status this page should answer with when the refusal ends the page. */
  status: number;
}

const INFO: Record<string, ErrorInfo> = {
  invalid_argument: { title: 'That request was not valid', hint: 'Check the query and filters, then try again.', retry: 'never', status: 400 },
  unknown_parameter: { title: 'Unknown parameter', hint: 'The tool does not accept one of the parameters sent.', retry: 'never', status: 400 },
  repeated_parameter: { title: 'Repeated parameter', hint: 'A single-valued parameter was sent more than once.', retry: 'never', status: 400 },
  region_mismatch: { title: 'Region does not match the market', hint: 'The region must equal the market this site serves.', retry: 'never', status: 400 },
  unknown_category: { title: 'Unknown category', hint: 'That category is not a leaf of this market’s taxonomy.', retry: 'never', status: 404 },
  unknown_tool: { title: 'Tool not published', hint: 'This market does not publish that tool.', retry: 'never', status: 404 },
  not_in_epoch: { title: 'Product not found', hint: 'This product is not in the catalog the market is currently serving.', retry: 'never', status: 404 },
  capability_unavailable: { title: 'Not available in this market yet', hint: 'The market is serving, but the data this view needs has not been published yet.', retry: 'after_publication', status: 503 },
  jurisdiction_not_configured: { title: 'Unknown market', hint: 'The configured market id is not one the API serves. Check CARTIQ_MARKET.', retry: 'never', status: 500 },
  jurisdiction_not_ready: { title: 'This market is still loading', hint: 'The catalog has not passed readiness yet. Try again in a little while, or run the UI in mock mode.', retry: 'backoff', status: 503 },
  draining: { title: 'Briefly unavailable', hint: 'The server that answered was shutting down. Retrying usually reaches another one.', retry: 'backoff', status: 503 },
  missing_key: { title: 'No API key configured', hint: 'Set CARTIQ_API_KEY on the server, or run in mock mode.', retry: 'never', status: 500 },
  invalid_key: { title: 'API key refused', hint: 'The key is unknown, revoked or not live yet. Check CARTIQ_API_KEY.', retry: 'never', status: 500 },
  rate_limited: { title: 'Too many requests', hint: 'The per-minute rate is spent.', retry: 'after_header', status: 429 },
  quota_exhausted: { title: 'Monthly quota used up', hint: 'The plan’s monthly quota is exhausted; retrying will not help until it renews.', retry: 'never', status: 429 },
  quota_unavailable: { title: 'Quota check unavailable', hint: 'Usage could not be verified just now.', retry: 'after_header', status: 503 },
  out_of_scope: { title: 'Not permitted', hint: 'This key cannot read that data.', retry: 'never', status: 403 },
  app_budget_exhausted: { title: 'Daily budget spent', hint: 'The app’s daily budget is spent.', retry: 'after_header', status: 429 },
  origin_not_allowed: { title: 'Origin not allowed', hint: 'The API refused a browser origin. This UI calls it from the server, so check any proxy in between.', retry: 'never', status: 502 },
  timeout: { title: 'The request timed out', hint: 'Try again in a moment.', retry: 'backoff', status: 504 },
  unavailable: { title: 'Search is temporarily unavailable', hint: 'A storage or search backend failed. Try again in a moment.', retry: 'backoff', status: 503 },
  internal: { title: 'Something went wrong', hint: 'The service failed while answering. Try again in a moment.', retry: 'backoff', status: 502 },
  network: { title: 'Could not reach the API', hint: 'The server could not connect to the CartIQ API. Check CARTIQ_API_URL and network access.', retry: 'backoff', status: 502 },
  bad_response: { title: 'Unexpected response', hint: 'The API answered with something this UI could not read.', retry: 'backoff', status: 502 },
};

const FALLBACK: ErrorInfo = { title: 'Request refused', hint: 'The API refused the request.', retry: 'never', status: 502 };

export function errorInfo(code: string): ErrorInfo {
  return INFO[code] ?? FALLBACK;
}

export class CartIQError extends Error {
  readonly code: string;
  /** HTTP status the API answered with (0 for network failures). */
  readonly status: number;
  /** Seconds from a `retry-after` header, when one was sent. */
  readonly retryAfter: number | null;
  readonly requestId: string | null;

  constructor(opts: { code: string; message: string; status: number; retryAfter?: number | null; requestId?: string | null }) {
    super(opts.message);
    this.name = 'CartIQError';
    this.code = opts.code;
    this.status = opts.status;
    this.retryAfter = opts.retryAfter ?? null;
    this.requestId = opts.requestId ?? null;
  }

  get info(): ErrorInfo {
    return errorInfo(this.code);
  }

  /** Whether a person (or a retry loop) should try again. */
  get retryable(): boolean {
    return this.info.retry === 'backoff' || this.info.retry === 'after_header';
  }
}

function isErrorBody(v: unknown): v is ApiErrorBody {
  return typeof v === 'object' && v !== null && typeof (v as ApiErrorBody).code === 'string' && typeof (v as ApiErrorBody).error === 'string';
}

/** Parse a `retry-after` header given as delta-seconds or an HTTP date. */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

/** Turn a non-2xx response (status, headers, parsed-or-not body) into a CartIQError. */
export function toCartIQError(status: number, headers: Headers, body: unknown): CartIQError {
  const retryAfter = parseRetryAfter(headers.get('retry-after'));
  const requestId = headers.get('x-request-id');
  if (isErrorBody(body)) {
    return new CartIQError({ code: body.code, message: body.error, status, retryAfter, requestId });
  }
  return new CartIQError({
    code: status >= 500 ? 'internal' : 'bad_response',
    message: `The API answered HTTP ${status} without a typed refusal.`,
    status,
    retryAfter,
    requestId,
  });
}

/** A sentence for the person, including the wait when the API named one. */
export function describeError(err: CartIQError): string {
  const info = err.info;
  if (info.retry === 'after_header' && err.retryAfter != null) {
    return `${info.hint} Try again in ${err.retryAfter} second${err.retryAfter === 1 ? '' : 's'}.`;
  }
  return info.hint;
}
