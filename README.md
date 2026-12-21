# SKSSF Event Hub

One link per event: posters, photos, videos, speeches and quotes. Only admins add content; visitors view, react and share.

Astro + React on Vercel, Supabase for database, login and files.

## Run on this computer (needs Docker)

```bash
npm install
npx supabase start          # prints the local URL and keys
cp .env.example .env        # fill in from: npx supabase status -o env
ADMIN_PASSWORD='choose-a-long-one' npm run add-admin -- you@example.com
npm run seed                # sample 20 Dec event (needs ffmpeg and the media files in seed-assets/, which are not in git)
npm run dev                 # http://localhost:4321  and  /admin
npm test
```

## Put it online (free plans)

1. Create a project at supabase.com. Then `npx supabase login`, `npx supabase link`, `npx supabase db push`.
2. Supabase > Authentication > Sign In / Providers: turn on **Anonymous sign-ins**. Without this, reactions fail.
3. Authentication > Rate Limits: raise anonymous sign-ins above 30 per hour. Many phones at one venue can share an address.
4. Recommended: create a Cloudflare Turnstile widget, put its secret in Supabase > Authentication > Attack Protection, and its site key in `.env`.
5. Put the hosted project's URL and keys in `.env`, then run `add-admin`.
6. In Vercel, add `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_KEY` (and the Turnstile site key if used) as environment variables, then `npx vercel deploy --prod`. Never add `SUPABASE_SECRET_KEY` to Vercel. The values are built into the site, so redeploy after changing them.
7. For the weekly ping, push to GitHub and add the two secrets named in `.github/workflows/keepalive.yml`.

## Free plan limits to watch

- 1 GB of files, 50 MB per file, and limited monthly bandwidth. Put long videos on YouTube (unlisted is fine).
- The admin panel shrinks photos on the phone, but does **not** shrink videos.
- There are no automatic backups. Run `npm run backup` after each event.
- Images can later move to Cloudflare R2: upload and address code is in `src/admin/api.ts` and `src/lib/storage.ts`.
