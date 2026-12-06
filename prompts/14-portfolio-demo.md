# Phase 14 — Portfolio demo mode, showcase page, demo deploy

You are a senior full-stack engineer preparing this project as a **public portfolio piece**. Anyone (a client, a recruiter) must be able to open a link and experience the whole system in 2 minutes without help, and understand the engineering behind it.
Read `CLAUDE.md`, `docs/SPEC.md` §4 and §11, `docs/DESIGN.md`, and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

This phase replaces phases 12 and 13 for the portfolio track. Phase 11 is optional (only the Telegram bot part is worth showing).

## Goal
A public demo at one domain where a visitor can log in as any role with one tap, place an order and watch it travel through the kitchen to a courier moving on the map, even when nobody else is online. Plus a showcase page and a repo README that explain the product and the engineering decisions.

## Tasks
1. **`DEMO_MODE` setting** (env, default off):
   - OTP: code `1111` always works for any phone and the login sheet shows `Demo: kod 1111`. Phase 03's startup guard stays: `OTP_DEV_CODE`/demo code is allowed only when `DEMO_MODE=true`, and `DEMO_MODE` refuses to start if a real SMS provider is configured.
   - Every login screen gets quick buttons: customer app `Demo mijoz sifatida kirish`; courier `Jasur sifatida kirish`; POS `Kassir (PIN 1234)` / `Oshxona (PIN 5678)`; admin `Menejer sifatida kirish`. POS gets the demo device token automatically.
   - A thin top banner on every app: `Demo versiya — buyurtmalar haqiqiy emas` with a link `Loyiha haqida` to the showcase page.
   - Disabled in demo: password/PIN changes, staff deletion, device revocation, image uploads (use seeded photos), settings that could break the demo (working hours forced open 24/7 in demo).
   - Stricter rate limits per IP (order create 10/hour) so the public demo cannot be spammed.
2. **Autopilot simulator** (Celery tasks, active only in `DEMO_MODE`, toggle `Avtopilot` in admin, default on):
   - When a `new` order exists and no staff acted for 10 s → accept with 1 "simulated" minute of prep (via the real transition service, `by` = system user `Avtopilot`).
   - 20 s later → `ready`; if no real courier claimed within 10 s → demo courier `Avtopilot kuryer` claims and picks up.
   - Courier position moves along a straight line from the restaurant to the customer address over 60 s (location every 3 s through the normal `courier.location` flow), then `delivered` with a cash payment equal to the total.
   - Real human actions always win: if a visitor accepts in the POS or claims in the courier app, the simulator stops touching that step.
   - Everything goes through the same services, so the demo also proves the real flow works.
3. **Nightly reset**: Celery beat at 04:00 Tashkent runs `seed_demo --reset` (orders, payments, shifts cleared; menu and zones restored).
4. **Demo content**: 10 dish photos in one consistent style (top-down on a plate, cream background) so the "lagan" look shines. Use AI-generated images or free-license photos; store license/source notes in `docs/CREDITS.md`. Optimise to WebP, 800 px + 400 px thumbnails.
5. **Showcase page** (`frontend/apps/showcase`, static, served at `/`), English with an Uzbek toggle:
   - Hero: product name, one-line pitch, `Try the live demo` buttons for the 4 apps (Customer, Courier, Kassa, Admin) with a hint: open Customer and Kassa side by side.
   - "How an order flows": the flow from README as an animated step diagram (pure CSS/SVG).
   - Screens gallery (phone frames for customer/courier, desktop frames for POS/admin) from `docs/screenshots/`.
   - Engineering highlights, short and concrete: order state machine with audit log; race-safe courier claim (`SELECT … FOR UPDATE`, test with concurrent claims); idempotency keys; WebSocket fan-out with one-time tickets; money as integers with snapshot pricing; zone pricing with point-in-polygon; design system with tokens.
   - Stack badges, architecture diagram (from `docs/ARCHITECTURE.md`), GitHub link, contact block (placeholder for my name/Telegram/email).
   - Same design system (`packages/ui`), Lighthouse ≥ 95 in all categories.
6. **One-domain routing** (cheapest hosting): nginx serves `/` showcase, `/app` customer, `/kuryer` courier, `/kassa` POS, `/admin-panel` admin, `/api` and `/ws` to Daphne (Django admin stays at `/django-admin`). Update Vite `base` paths and PWA scopes accordingly.
7. **Demo deploy** (`infra/docker-compose.demo.yml`, `docs/DEPLOY_DEMO.md` in Uzbek): one small VPS (2 vCPU / 2–4 GB RAM), Caddy or nginx + Let's Encrypt, single `docker compose up -d`, env template, how to point a domain. Basic Sentry. No backups needed beyond the nightly reseed.
8. **Demo video and GIFs**: a Playwright script `e2e/record-demo.spec.ts` that runs the golden scenario across customer (mobile viewport), POS and courier contexts with `recordVideo`, then an `ffmpeg` script that combines them side by side into `docs/media/qozon-demo.mp4` (≤ 90 s) and 3 short GIFs (ordering, POS board, live courier map) for the README.
9. **Repo README.md** (English, for GitHub): pitch, GIFs, live demo link, features per app, architecture diagram, stack, engineering highlights (same as showcase), "Run locally in one command" (`make demo`), tests and CI badge, roadmap (offline POS, online payments, fiscal integration, native wrapper) to show you know what production needs.
10. `make demo`: builds and starts everything locally in `DEMO_MODE` with seed data and prints the URLs.

## Constraints
- The simulator and demo shortcuts must be impossible to enable by accident in production (`DEMO_MODE` false by default, loud startup log line when true).
- Do not weaken the real services for the demo; demo behaviour lives in `demo/` modules and settings only.

## Acceptance criteria
- [ ] Fresh visitor, nobody else online: opens `/app`, taps `Demo mijoz sifatida kirish`, orders Osh + Somsa × 2 + Coca-Cola → `Jami 93 000 so'm` → within ~2 minutes sees `Tayyorlanmoqda` → `Kuryer yo'lda` with the courier dot moving on the map → `Yetkazildi. Yoqimli ishtaha!`.
- [ ] If the visitor has `/kassa` open and taps `Qabul qilish` first, the autopilot does not accept again (status log shows the human).
- [ ] Every app's login has working one-tap demo buttons; `Demo: kod 1111` works; with `DEMO_MODE=false` code 1111 is rejected (test).
- [ ] Nightly reset leaves exactly the seed state (test runs the task).
- [ ] Showcase page: Lighthouse ≥ 95 in performance, accessibility, best practices, SEO; all demo links work under one domain.
- [ ] `docs/media/qozon-demo.mp4` and 3 GIFs are generated by the script; README renders them.
- [ ] `make demo` works on a clean machine with Docker only.
- [ ] Tests, lint, typecheck pass.

## Verify
```
make demo            # open the printed URLs
pnpm dlx playwright test e2e/record-demo.spec.ts && ./scripts/build-demo-video.sh
```

## When done
Append to `docs/PROGRESS.md` and give me: the demo URL structure, the text I can paste into a portfolio/freelance profile (EN and UZ, 3–4 sentences each), and what to show first in a 2-minute screen share.
