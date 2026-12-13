import type { APIRoute } from 'astro';
import { getConfig } from '@/lib/server';
import { DEFAULT_API_URL, mcpUrl } from '@/lib/config';

// An llms.txt (https://llmstxt.org/) describing this site and, more usefully,
// how an agent can skip the HTML and call the same tools directly.
export const GET: APIRoute = ({ site, url }) => {
  const config = getConfig();
  const origin = (site ?? url).origin;
  const api = config.mock ? DEFAULT_API_URL : config.apiUrl;
  const body = `# CartIQ commerce search

> A reference commerce-search UI over the CartIQ market API (market: ${config.market}). Every page is rendered from a market tool call, so agents should call the tools directly rather than scrape HTML.${config.mock ? '\n> This deployment runs in mock mode: its products and prices are invented fixtures.' : ''}

## Pages

- [Search](${origin}/search?q=headphones): \`/search?q=<text>\` — results with verified prices, facet coverage, price ceiling and in-stock filters, and any rejected filters echoed back
- [Product](${origin}/product/{sku_id}): offers table, 30-day price history and alternatives for one SKU
- [Compare](${origin}/compare?ids={sku_id},{sku_id}): products aligned facet by facet
- [Category](${origin}/category/{slug}): products in one category leaf
- [Connect an agent](${origin}/connect): MCP setup

## For agents

- MCP (hosted, Streamable HTTP, JSON responses): ${mcpUrl(api, config.market)} — send \`Authorization: Bearer <key>\`
- MCP (local, stdio): the \`cartiq-mcp\` command from https://github.com/cartiq-ai/cartiq-mcp
- REST: \`GET ${api}/markets/${config.market}/v1/<tool>\` with \`Authorization: Bearer <key>\`
- Capabilities (free, no key): ${api}/markets/${config.market}/describe
- OpenAPI: ${api}/openapi.json

## Conventions

- Prices are integers in minor units of the response's \`price_currency\`.
- Refusals are \`{"code", "error"}\`; act on \`code\`. \`rate_limited\` carries a \`retry-after\` header.
- An empty list, a \`null\` and a refusal mean different things; each response schema says which applies.

## Optional

- [Source code (MIT)](https://github.com/cartiq-ai/cartiq-ui)
- [CartIQ](https://www.cartiq.net)
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
