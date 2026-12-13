// Resolve runtime configuration from environment variables. Pure, so it can be
// unit tested; `server.ts` feeds it the real environment.

export const DEFAULT_API_URL = 'https://serve.cartiq.net';
export const DEFAULT_MARKET = 'sg';

export interface RawEnv {
  CARTIQ_API_KEY?: string | undefined;
  CARTIQ_API_URL?: string | undefined;
  CARTIQ_MARKET?: string | undefined;
  CARTIQ_CURRENCY?: string | undefined;
  CARTIQ_MOCK?: string | undefined;
}

export interface Config {
  apiUrl: string;
  market: string;
  apiKey: string | null;
  currency: string | null;
  mock: boolean;
  /** Why mock mode is on, for the banner. */
  mockReason: 'forced' | 'no_key' | null;
}

function truthy(v: string | undefined): boolean | null {
  if (v == null || v.trim() === '') return null;
  return /^(1|true|yes|on)$/i.test(v.trim());
}

export function resolveConfig(env: RawEnv): Config {
  const apiKey = env.CARTIQ_API_KEY?.trim() || null;
  const forced = truthy(env.CARTIQ_MOCK);
  const mock = forced ?? !apiKey;
  const market = (env.CARTIQ_MARKET?.trim() || DEFAULT_MARKET).toLowerCase();
  if (!/^[a-z0-9_-]{1,32}$/.test(market)) {
    throw new Error(`CARTIQ_MARKET must be a market id such as "sg"; got "${market}".`);
  }
  return {
    apiUrl: (env.CARTIQ_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, ''),
    market,
    apiKey,
    currency: env.CARTIQ_CURRENCY?.trim().toUpperCase() || null,
    mock,
    mockReason: !mock ? null : forced ? 'forced' : 'no_key',
  };
}

/** The hosted MCP endpoint for a market. */
export function mcpUrl(apiUrl: string, market: string): string {
  return `${apiUrl.replace(/\/+$/, '')}/markets/${market}/mcp`;
}
