import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import { cacheVercel } from '@astrojs/vercel/cache';
import react from '@astrojs/react';

export default defineConfig({
  output: 'server',
  adapter: vercel(),
  cache: { provider: cacheVercel() },
  integrations: [react()],
  devToolbar: { enabled: false },
});
