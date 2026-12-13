# metawebpunks.xyz on the estate stack

Modeled on desirableproperties.org (`shiftshapr/desirable-properties`, `challenge-site/`), taking only its
generic parts: sign-in, admin allowlist, support, broadcast with unsubscribe, beta flags, staging/main.
Left out on purpose: site messages (not needed here, Daveed 13 Dec 2026), DP's loop, events and blueberries.

## What's where

| Piece | Code | Notes |
|---|---|---|
| Static site | `public/` | Served as is. `/folder/` falls back to `/folder/index.html` (`next.config.ts`). |
| Sign-in | `src/lib/web3auth-login.ts`, `src/app/api/auth/*` | Web3Auth (Google or email) → Gov Hub `/api/auth/web3auth` verifies → encrypted `mwp_session` cookie (jose). |
| Admin | `/admin/`, `src/lib/admin-auth.ts` | Admin = signed-in email in `MWP_ADMIN_EMAILS` or added in the Admins tab (`mwp_admin_user`). |
| Support | `/support/`, `src/lib/support-store.ts`, `src/app/api/support/*` | Tickets in Postgres (`mwp_support_ticket`). Email alert to `MWP_SUPPORT_ALERT_EMAIL`, copy to the sender. |
| Song requests | `public/request/` → `POST /api/support/song-request/` | A ticket with category `song_request` and the form JSON. **No sign-in needed**, email optional (Daveed, 13 Dec 2026). Hidden trap field; 5 per hour per IP, 3 per day per email. If the API is off or down, the page opens an email to songs@ as before. |
| Broadcast | Admin → Broadcast, `src/lib/broadcast.ts` | Audience: confirmed `mwp_subscriber` rows (double opt-in from the songs pages or the request form). Test send, then type SEND. One-click unsubscribe (link + `List-Unsubscribe` header). |
| Beta flags | `src/lib/flags.ts` | On in staging, off in prod. `MWP_FLAG_<NAME>=on|off` on a box overrides. On staging only, `?preview=<name>|all|off` on any page sets it for your browser. |

Flags today: `song_requests`, `song_signup`, `support_page`. To release one on metawebpunks.xyz, add
`MWP_FLAG_<NAME>=on` to box #1's `.env.local` and redeploy (or remove the flag from the code).

## One-time setup per box

1. **Postgres**: a database and user `metawebpunks` (tables are created on first request).
2. **`.env.local`** in the checkout, from `.env.example`. A different `AUTH_SESSION_SECRET` per box.
3. **Web3Auth dashboard**: add `https://metawebpunks.xyz` to the production devnet project's allowed origins, and
   `https://staging.metawebpunks.xyz` to the staging project's (client IDs are in `ecosystem*.config.js`; they are the
   estate's existing ones, so Gov Hub already accepts their tokens).
4. **Resend**: verify `metawebpunks.xyz` as a sending domain (adds DNS records in Cloudflare), put the key in `RESEND_API_KEY`.
   Without it the site works but sends no email, and Broadcast refuses to send.
5. **nginx**: proxy the host to the PM2 port (`deploy/nginx-metawebpunks.conf`) instead of serving files from disk.
6. **Pull-deploy**: switch the repo's job on each box from syncing files to running
   `deploy/build-and-restart.sh staging` (box #2) or `deploy/build-and-restart.sh prod` (box #1) after the pull.
   Check the ports (3031/3032) are free first; `PORT=` in `.env.local` overrides.

## Hermes (support agent)

With `Authorization: Bearer $MWP_HERMES_API_KEY`:

- `GET /api/support/admin/tickets/?category=song_request&status=open`: the queue.
- `GET /api/support/admin/tickets/<id>/`: one ticket, with the request JSON.
- `PATCH /api/support/admin/tickets/<id>/` with any of `{ status, outcome: accepted|declined|made, songUrl, draftReply: {subject, body}, note: {text, kind} }`.

Hermes drafts replies; only a signed-in admin can send one (`send-reply`). Runbook for song requests:
**accept** (topic the band can take a clear, hopeful stand on: set `outcome: accepted`, note why),
**decline** (private people, hate, someone else's lyrics: `outcome: declined`, draft a kind reply),
**made** (after the daily run uses it: `outcome: made`, `songUrl` = the pad, draft "your song is out").
