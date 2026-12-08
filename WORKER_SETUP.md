# RappsMD Community — GitHub JSON + Cloudflare Worker

## 1. Private database repository
Create a separate **private** GitHub repository named `RappsMD-Database` under your account. Initialize it with a README so the default `main` branch exists. Keep the existing `RappsMD` website repository public for GitHub Pages. Never place private user records in the public website repository.

Worker creates these JSON files on its first request:
- `users.json` — account records with salted PBKDF2-SHA256 password hashes (never plaintext).
- `rooms.json` — public/private rooms and membership.
- `messages.json` — chat history.
- `watchparty.json` — YouTube playback state.

## 2. GitHub token
Create a fine-grained personal access token restricted to **only** `RappsMD-Database`. Grant only **Contents: Read and write**. Add it as Cloudflare Worker secret `GITHUB_TOKEN`. Do not put this token in the website repo or browser code.

## 3. Cloudflare Worker
Deploy `cloudflare-worker/src/index.js` using Cloudflare Workers. Set variables from `cloudflare-worker/wrangler.toml` and add these secrets:
- `GITHUB_TOKEN`: fine-grained token described above.
- `APP_SECRET`: a random private secret of at least 32 bytes.
- `ADMIN_EMAIL`: email address that should receive the first admin role (set this before that account registers).

Set `ALLOWED_ORIGINS` to the GitHub Pages origin only (for example `https://rappsxyz.github.io`). Deploy and copy the Worker URL.

## 4. Connect the website
Edit `assets/js/api-config.js` and replace the placeholder with the Worker URL, then commit. Visit `/health` on the Worker URL to verify it responds.

## 5. API routes
- POST `/api/register`, POST `/api/login`, GET `/api/me`
- GET/POST `/api/rooms`, POST `/api/rooms/join`
- GET/POST `/api/messages?room=general&after=0`
- GET/PUT `/api/watch?room=general`

## Important limitations
This is a small-community JSON-backed starter. Each update creates a GitHub commit; it is not a transactional high-traffic chat database. Polling is used for chat/watch synchronization, not true socket realtime. Add Cloudflare rate limiting/Turnstile and moderation tools before large public launch. GitHub commit conflicts can occur under concurrent writes. YouTube embeds remain subject to YouTube restrictions.
