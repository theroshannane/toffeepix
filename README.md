# ToffeePix

Describe an idea, see what it costs, get images, video, short films, sound, 3D, editable posts and ad campaigns. Failed work is refunded. Workflows and agents do it on their own, teams share it, clients approve it from a link, and other apps or AI assistants can drive it with a key.

Live at https://toffeepix.com. Visitors can open every studio and see prices without an account; they are asked to sign up only when they press make.

ToffeePix is open source under the GNU AGPL v3 (see `LICENSE`). Where an open-source AI model matches the quality asked for (Z-Image Turbo, Qwen-Image, LTX-2.3, ACE-Step), it is picked ahead of closed ones.

| To | Run |
|---|---|
| Work on it | `npm run dev` (http://localhost:3040, needs `.env.local`) |
| Test it | `npm run typecheck && npm test` |
| Walk through every page in Chrome | `python3 e2e/journey.py <folder for screenshots>` with the dev server on |
| Put it online | copy `deploy/env.deploy.example` to `deploy/.env.deploy`, fill in your server, then `deploy/deploy.sh` |
| Add a key on the server | `deploy/set-secret.sh FAL_KEY` (also `GEMINI_API_KEY`, `MAIL_WEBHOOK_URL`, `CONTACT_EMAIL`, `LEGAL_NAME`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) |

Go back to the version before: on the server, `docker tag uci-app:previous uci-app`, then `cd /opt/uci && docker compose --env-file stack.conf up -d`.

- Until a provider key is set, pictures and video are labelled samples.
- Visitors: the studio pages in `src/lib/open-pages.ts` open without an account (the proxy sends everything else to sign-in). The API gives a visitor a read-only pass (`guestMay` in `src/server/api/app.ts`) that sees empty lists and prices against the free credits; anything that makes or changes something answers 401, which opens the sign-up box over the page (`src/features/account/join-dialog.tsx`).
- Google sign-in: create an OAuth client (type Web application) in Google Cloud with the redirect URI `https://<host>/api/auth/callback/google`, then `deploy/set-secret.sh GOOGLE_CLIENT_ID` and `deploy/set-secret.sh GOOGLE_CLIENT_SECRET`. The "Continue with Google" button shows only when both are set. A new account from Google meets the same rules as the email form (invite code when one is set, 5 a day per address). What a visitor typed before going to Google is put back when they return (`src/client/draft.ts`).
- Menu: a top bar with dropdowns on wide screens (`src/features/shell/menu.ts`, `top-nav.tsx`), the bar at the bottom on phones. Home carries the highlights: a slideshow of ideas and the studio cards (`highlights.tsx`).
- Sign-ups: with `INVITE_CODE` empty in `/opt/uci/stack.conf` anyone may join (at most 5 new accounts a day from one address); set a code to make it invite-only again. The owner's email always needs `OWNER_CODE`.
- Prices and plans: `src/lib/plans.ts`, `src/lib/models.ts`. Everything that moves credits: `src/server/credits.ts`.
- n8n alerts and password emails: `deploy/n8n/build.mjs`. Password emails start once the workflow is published and `MAIL_WEBHOOK_URL` is set.
- Studios: film `src/server/films.ts` and `src/server/cut.ts`, sound `src/server/audio.ts`, characters `src/server/characters.ts`, search `src/server/brain.ts`, quality `src/server/review.ts`, posts `src/features/designs`, 3D and worlds `src/server/worlds.ts`.
- Workflows and agents: steps in `src/lib/workflow.ts`, agents in `src/lib/agents.ts`, the engine in `src/server/runs/` (the worker moves runs along; every run has a credit limit and asks before going over).
- Teams `src/server/api/team.ts` (roles are checked for every request in `src/server/api/app.ts`), client review links `src/server/api/review.ts` (page `/review/<token>`, no account), templates `src/server/api/gallery.ts` (shared copies leave out private things; the owner approves them on `/admin`), memory `/memory`.
- Developers (`/developers`): keys are hashed and shown once; test keys (`uci_test_`) make free samples (`src/server/test-mode.ts`). Signed webhooks `src/server/hooks.ts`, sent by the worker with retries. AI assistants connect over MCP at `/api/v1/mcp` with a key (`src/server/api/mcp.ts`); every tool goes through the same routes and checks.
