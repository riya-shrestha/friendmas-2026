# Friendmas 2026

Party games for Friendmas, Friday December 18. One Next.js site on Vercel:

| URL | What | Code |
|---|---|---|
| `/` | Home page with a button for each game | `app/page.tsx` |
| `/bingo` | Santa Bingo, the icebreaker | `app/bingo/`, `components/bingo/`, `lib/bingo/`, `tests/` |
| `/chrillion` | Chrillion (Christmas Krillion) | `app/chrillion/` (placeholder for now) |

## Adding Chrillion

`app/chrillion/page.tsx` is a "Coming soon" placeholder. Replace it in one of these ways:

**Plain HTML/JS/CSS game**
1. Delete `app/chrillion/page.tsx`.
2. Put the game files in `public/chrillion/` with `index.html` as the entry point. Use relative paths for scripts and images (`./game.js`, not `/game.js`).
3. In `next.config.ts`, uncomment the `redirects()` block so `/chrillion` opens `public/chrillion/index.html`.

**React / Next.js game**
- Build it as pages under `app/chrillion/`, with components in `components/chrillion/` and helpers in `lib/chrillion/`.
- The shared look (Tailwind colors `pine`, `santa`, `snow`, `gold`, plus classes `card`, `btn`, `btn-red`, `btn-ghost`, `field`) is in `app/globals.css` if you want it.

**Ground rules**
- Don't change anything under `bingo/` folders.
- If Chrillion needs a database, the Neon Postgres connection is shared: `getDb()` in `lib/db.ts`, `DATABASE_URL` in the environment. Prefix every table with `chrillion_`. Santa Bingo's tables all start with `bingo_`.
- Work on a branch and open a pull request. Vercel gives each branch its own preview URL to test on phones. If something broken does land on `main`, Vercel keeps the last working version live.
- Run `npm run build` before merging; a failed build blocks the whole site from updating.

## Deploying on Vercel

1. Import this repo in Vercel (Add New → Project).
2. Under Environment Variables, add `HOST_PASSCODE` (the password for `/bingo/host`, 6+ characters).
3. Deploy.
4. In the project's Storage tab, create a Neon Postgres database and connect it to this project. This sets `DATABASE_URL`.
5. Redeploy (Deployments → ⋯ → Redeploy). Santa Bingo creates its tables and default prompts on the first visit.

Optional: `HOST_EMAIL` (shows the Host link for that guest; defaults to riya.emrys@gmail.com), `SESSION_SECRET` (otherwise derived from `DATABASE_URL`), `SITE_URL` (otherwise taken from the request).

## Santa Bingo pages

- `/bingo` join · `/bingo/board` your board · `/bingo/code` your QR badge · `/bingo/s/<token>` scan landing
- `/bingo/leaderboard` first bingo, first blackout, most squares (public, auto-refreshes; good for a TV)
- `/bingo/poster` join QR for the door (goes straight to Santa Bingo) · `/bingo/host` host controls

## Develop

```bash
npm install
LOCAL_PGLITE=1 LOCAL_PGLITE_DIR=./.pglite HOST_PASSCODE=localpass npm run dev   # in-memory Postgres, no setup
npm test                                                                         # Santa Bingo rule tests
```
