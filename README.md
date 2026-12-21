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
7. For the daily check, push to GitHub and add the four secrets named in `.github/workflows/keepalive.yml`. See "Usage alerts".

## Free plan limits to watch

- 1 GB of files, 50 MB per file, and limited monthly bandwidth. Put long videos on YouTube (unlisted is fine).
- The admin panel shrinks photos on the phone, but does **not** shrink videos.
- There are no automatic backups. After each event, use **Download backup** on the admin dashboard or run `npm run backup`.
- Images can later move to Cloudflare R2: upload and address code is in `src/admin/api.ts` and `src/lib/storage.ts`.

## Logo and app icons

The logo is in `src/assets/brand/`. After changing it, run `npm run icons` to remake the app icons and iPhone start screens in `public/`. `public/sw.js` lets the installed app open without internet.

## Usage alerts on Telegram

Once a day GitHub checks how full the database and file storage are. At 70% or more, or if the database does not answer, a Telegram bot messages you. Monthly bandwidth is not included, because neither Supabase nor Vercel offers it to free accounts through an API. Supabase emails you about that one.

1. In Telegram, message **@BotFather**, send `/newbot`, and put the token in `.env` as `TELEGRAM_BOT_TOKEN`.
2. Send your new bot any message, then run `npm run usage-alert -- --chat-id` and put the result in `.env`.
3. Test: `npm run usage-alert -- --report`.
4. Add both values as GitHub secrets: `gh secret set TELEGRAM_BOT_TOKEN` and `gh secret set TELEGRAM_CHAT_ID`.

The schedule only runs from the `main` branch.

## Restore a backup

Unzip a downloaded backup first, or use a folder made by `npm run backup`.

```bash
npm run restore -- backups/2026-12-21T1430          # shows what would change
npm run restore -- backups/2026-12-21T1430 --yes    # does it
```

It writes to the project in `.env`. Events and posts in the backup overwrite the current ones; anything newer is kept. For a new project, first run `npx supabase db push`. Passwords are not in backups, so run `add-admin` again there.
