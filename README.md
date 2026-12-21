# CartIQ UI

[![CI](https://github.com/cartiq-ai/cartiq-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/cartiq-ai/cartiq-ui/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/cartiq-ai/cartiq-ui)](LICENSE)

A reference commerce-search UI over the [CartIQ](https://www.cartiq.net) market API, built with [Astro](https://astro.build) and Tailwind CSS.

It shows how to build a shopping front end on CartIQ's tools: search with honest facet coverage, product pages with offers and price history, alternatives, side-by-side comparison, and a page that tells AI agents how to connect to the same catalog over MCP. Every API call runs on the server, so your API key never reaches the browser.

It runs out of the box in **mock mode** with bundled fixture data, so you can try it without a key.

## Features

- **Search** (`/search?q=`) — results with verified prices and stock, a price ceiling, an in-stock toggle, ordering, and facet filters. Each facet shows its `facet_coverage` (the share of results that actually carry it). Filters the API could not apply come back in `rejected_filters` and are shown, never silently dropped. Soft facets (preferences) are labelled as such.
- **Product** (`/product/{sku_id}`) — facets, GTIN, an offers table (item, shipping, delivered cost, stock, verification age), a 30-day price-history sparkline per offer (inline SVG, no chart library; unknown days stay blank), and alternatives from the product's competitive set.
- **Compare** (`/compare?ids=a,b,c`) — products aligned on the market's facet vocabulary, with differences, incomplete facets and undeclared facets called out.
- **Category** (`/category/{slug}`) — products in one category leaf via `browse`.
- **Connect** (`/connect`) — MCP setup for Claude Desktop, Claude Code, Cursor and other clients, using either the local `cartiq-mcp` stdio server or the hosted endpoint, plus the market's live tool list from `describe`.
- **`/llms.txt`** — a machine-readable summary pointing agents at the API and MCP endpoints.
- **Typed refusals** — every `{"code", "error"}` refusal from the API is mapped to a clear message and an appropriate HTTP status: `jurisdiction_not_ready`, `rate_limited` (with its `retry-after`), `invalid_argument`, `not_in_epoch`, `capability_unavailable` and the rest.
- Accessible markup (landmarks, labelled controls, keyboard tabs, skip link) and light/dark themes that follow the system setting, with a toggle.
- Works without client-side JavaScript. The only scripts are the theme toggle, auto-applying filters, copy buttons and the tab switcher.

## Screenshots

_Screenshots coming soon._

| Page | Screenshot |
|---|---|
| Home | _todo_ |
| Search with facets | _todo_ |
| Product with offers and price history | _todo_ |
| Compare | _todo_ |
| Connect an agent | _todo_ |

## Quick start (mock mode)

Requires Node.js 22.23 or later.

```sh
npm install
npm run dev
```

Open <http://localhost:4321>. With no `CARTIQ_API_KEY` set, the app serves fixture responses that follow the API's response schemas, and every page shows a **Mock mode** banner. All products, prices and merchants in the fixtures are invented.

To demo the error states in mock mode, add `mock_error=<code>` to any page URL, for example:

- `/search?q=headphones&mock_error=rate_limited`
- `/search?q=headphones&mock_error=jurisdiction_not_ready`
- `/product/a1f04c7e9b2d3e10?mock_error=capability_unavailable`

Live mode ignores this parameter.

## Using a real key

```sh
cp .env.example .env
# set CARTIQ_API_KEY and, if you like, CARTIQ_MARKET
npm run dev
```

### Environment variables

All variables are read on the server at runtime. None of them are sent to the browser.

| Variable | Default | Meaning |
|---|---|---|
| `CARTIQ_API_KEY` | _unset_ | Your CartIQ API key, sent as `Authorization: Bearer …`. When it is unset, the app runs in mock mode. |
| `CARTIQ_MARKET` | `sg` | The market (jurisdiction) to query: `GET /markets/{market}/v1/<tool>`. |
| `CARTIQ_API_URL` | `https://serve.cartiq.net` | API base URL override. |
| `CARTIQ_CURRENCY` | _unset_ | Ask for prices in the market's native currency (for example `SGD` in `sg`) instead of its reference currency. Converted answers carry `price_conversion`, which the UI shows. |
| `CARTIQ_MOCK` | _auto_ | `1` forces mock mode, even with a key. `0` forces live mode. When unset, the app uses mock mode only if no key is set. |
| `SITE_URL` | _request origin_ | Public URL for canonical links. Read at build time. |
| `HOST` / `PORT` | `localhost` / `4321` | Listen address for the built Node server. |

Prices from the API are integers in the minor units of the response's `price_currency`. The UI formats them with `Intl.NumberFormat` using each currency's own number of decimal places (0 for JPY, 3 for KWD). The price-ceiling input is converted to minor units with string arithmetic, so no floating-point drift creeps in.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run check` | `astro check` (TypeScript strict, including `.astro` files) |
| `npm test` | Vitest unit tests for the API client, error mapping, money formatting, mock market and helpers |
| `npm run build` | Production build to `dist/` |
| `npm start` | Run the built Node server (`node ./dist/server/entry.mjs`) |
| `npm run preview` | Preview the production build |

## Project layout

```
src/
  lib/
    client.ts        API client: URL building, Bearer auth, typed refusals
    errors.ts        refusal codes -> message, retry policy, HTTP status
    money.ts         minor-unit formatting and parsing
    config.ts        environment -> config (mock mode decision)
    server.ts        per-request client (server-only)
    types.ts         response types from the OpenAPI contract
    facets.ts        facet grouping and URL helpers
    sparkline.ts     SVG geometry for price history
    mock/            fixture catalog and an in-process fetch that answers like the API
  components/        Astro components (no UI framework)
  layouts/           BaseLayout with header, footer, mock banner, theme
  pages/             index, search, product/[id], compare, category/[slug], connect, llms.txt, 404
test/                vitest suites
```

Mock mode works by plugging a `fetch` implementation into the real client. URL building, header handling and error parsing therefore run the same way in mock and live modes.

## Deploy

The default build is server-rendered (`output: 'server'`) with the [Node adapter](https://docs.astro.build/en/guides/integrations-guide/node/) in standalone mode:

```sh
npm ci
npm run build
CARTIQ_API_KEY=... HOST=0.0.0.0 PORT=8080 npm start
```

Any host that runs Node 22 works, including a container, a VM or a PaaS. Set the environment variables in the host's secret store.

### Cloudflare

```sh
npx astro add cloudflare
```

This swaps the adapter in `astro.config.mjs` for `@astrojs/cloudflare`. Then remove the `node` import and adapter. Set `CARTIQ_API_KEY` and the other variables as Worker secrets or variables, for example with `npx wrangler secret put CARTIQ_API_KEY`. The app reads them through `astro:env`, so they are resolved per request at runtime and not baked into the bundle.

### Vercel

```sh
npx astro add vercel
```

This swaps the adapter for `@astrojs/vercel`. Remove the `node` import and adapter, then set the variables in the Vercel project settings under **Environment Variables**.

On any adapter, the API key stays server-side because it is declared as an `astro:env` secret with `context: 'server'`. Only server code ever reads it.

## API reference

- Tools: `GET https://serve.cartiq.net/markets/{market}/v1/<tool>`, with `Authorization: Bearer <key>`
- Capabilities, free and without a key: `GET https://serve.cartiq.net/markets/{market}/describe`
- OpenAPI contract: `https://serve.cartiq.net/openapi.json`
- MCP:
  - Hosted: `https://serve.cartiq.net/markets/{market}/mcp`
  - Local stdio server: [github.com/cartiq-ai/cartiq-mcp](https://github.com/cartiq-ai/cartiq-mcp)

This UI uses `search`, `browse`, `product`, `offers`, `price_history`, `alternatives`, `compare` and `describe`.

## Contributing

Issues and pull requests are welcome. Please run `npm run check && npm test && npm run build` before opening a PR.

### Releasing

1. Move the `[Unreleased]` entries in [CHANGELOG.md](CHANGELOG.md) into a new `## [X.Y.Z] - YYYY-MM-DD` section.
2. Tag the release commit `vX.Y.Z` and push the tag (`git tag vX.Y.Z && git push origin vX.Y.Z`).
3. The release workflow publishes a GitHub Release with that changelog section as its notes. It fails if the section is missing.

## License

[MIT](LICENSE) © 2026 CartIQ
