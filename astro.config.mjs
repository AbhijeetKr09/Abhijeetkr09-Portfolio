// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// TODO(owner): set the real domain (plan item 9). Until then canonical URLs,
// the sitemap and JSON-LD use this reserved placeholder. Override with SITE_URL.
const site = process.env.SITE_URL ?? 'https://abhijeetkumar.example';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    // The whole stylesheet is a few KB; inlining removes the only render-blocking request.
    inlineStylesheets: 'always',
  },
  markdown: {
    // code in blog posts uses the site's own colours
    shikiConfig: { theme: 'css-variables' },
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/lab/'),
    }),
  ],
});
