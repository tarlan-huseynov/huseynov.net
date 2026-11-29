// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://huseynov.net',
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  output: 'static',
  trailingSlash: 'never',
  build: {
    // Emit /about.html rather than /about/index.html so the S3 + OAC origin
    // can serve it without a directory-index rewrite for every route.
    format: 'file',
    assets: '_astro',
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  prefetch: false,
  devToolbar: { enabled: false },
});
