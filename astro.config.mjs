import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import { cacheVercel } from '@astrojs/vercel/cache';
import react from '@astrojs/react';

export default defineConfig({
  output: 'server',
  adapter: vercel(),
  cache: { provider: cacheVercel() },
  integrations: [react()],
  // Each deploy deletes the previous CSS files, and phones often reopen an older copy of a page.
  // With the styles inside the page, that copy still looks right.
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
