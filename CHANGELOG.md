# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Reference commerce-search UI over the CartIQ market API, built with Astro and Tailwind CSS.
- Search with facet filters and facet coverage, product pages with offers and 30-day price history, alternatives, side-by-side comparison and category browsing.
- A `/connect` page with MCP setup for common clients, and a machine-readable `/llms.txt`.
- Mock mode with bundled fixture data, so the UI runs without an API key.
- Clear messages for every typed API refusal.

### Fixed

- Selected facets whose value contains `=` are kept intact on the search page (#20).

### Security

- Merchant links on product pages are rendered only for http(s) URLs, and the JSON-LD block is escaped.
- `css-what` is pinned to 8.1.0 through an npm override to clear three Dependabot alerts.

[Unreleased]: https://github.com/cartiq-ai/cartiq-ui/commits/main
