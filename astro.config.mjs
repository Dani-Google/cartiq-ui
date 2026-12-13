// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

// Server-side rendering on Node by default. See README "Deploy" for the
// Cloudflare and Vercel adapters.
export default defineConfig({
  // Public URL for canonical links; when unset, pages use the request's origin.
  site: process.env.SITE_URL || undefined,
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    // Every variable is server-only. The API key is a secret and is never
    // serialised into client bundles.
    schema: {
      CARTIQ_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      CARTIQ_API_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CARTIQ_MARKET: envField.string({ context: 'server', access: 'secret', optional: true }),
      CARTIQ_CURRENCY: envField.string({ context: 'server', access: 'secret', optional: true }),
      CARTIQ_MOCK: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
