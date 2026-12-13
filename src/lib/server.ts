// Server-only glue: read the environment once per request and build a client.
// Never import this from a client-side <script>.

import { getSecret } from 'astro:env/server';
import { CartIQClient } from './client';
import { resolveConfig, type Config } from './config';
import { MOCK_ERROR_HEADER, SIMULATABLE, mockFetch } from './mock/server';

export function getConfig(): Config {
  return resolveConfig({
    CARTIQ_API_KEY: getSecret('CARTIQ_API_KEY'),
    CARTIQ_API_URL: getSecret('CARTIQ_API_URL'),
    CARTIQ_MARKET: getSecret('CARTIQ_MARKET'),
    CARTIQ_CURRENCY: getSecret('CARTIQ_CURRENCY'),
    CARTIQ_MOCK: getSecret('CARTIQ_MOCK'),
  });
}

/**
 * A client for this request. In mock mode, `?mock_error=<code>` on the page URL
 * makes every call answer with that refusal, to demo the error states.
 */
export function getClient(url: URL, config: Config = getConfig()): CartIQClient {
  const headers: Record<string, string> = {};
  if (config.mock) {
    const simulated = url.searchParams.get('mock_error');
    if (simulated && SIMULATABLE.includes(simulated)) headers[MOCK_ERROR_HEADER] = simulated;
  }
  return new CartIQClient({
    baseUrl: config.apiUrl,
    market: config.market,
    apiKey: config.mock ? null : config.apiKey,
    currency: config.currency,
    fetch: config.mock ? mockFetch : undefined,
    headers,
  });
}
