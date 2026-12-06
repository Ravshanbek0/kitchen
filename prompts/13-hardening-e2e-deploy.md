# Phase 13 — Hardening, full E2E, deploy

You are a senior engineer responsible for taking this system to production.
Read `CLAUDE.md`, `docs/SPEC.md` §9 and §11 (all of it), `docs/PROGRESS.md` (all open issues), and the docs in `docs/` first.
Start in plan mode: list what you will check and change, ordered by risk. Wait for my OK.

## Goal
The golden scenario runs automatically end to end across all four apps, known gaps are closed or documented, security and backups are in place, and there is a repeatable way to deploy to a single VPS with HTTPS.

## Tasks
1. **Golden scenario E2E** (`e2e/` at repo root, Playwright, one test file, four browser contexts: customer mobile, courier mobile ×2, POS 1280×800, admin desktop) against a fresh seeded stack: steps 1–10 of SPEC §11 plus the offline extension, asserting the exact texts and numbers. Runs in CI on every push to `main` (docker compose services in CI).
2. **Security pass**: permission matrix tests complete for every endpoint; OTP and login rate limits verified; CORS/CSRF settings; secure cookies/headers (HSTS, CSP for each app, `X-Content-Type-Options`); file upload validation (type, size ≤ 5 MB, re-encode images); Django `check --deploy` clean; dependency audit (`pip-audit`, `pnpm audit`) with fixes or documented exceptions.
3. **Performance**: verify SPEC §9 targets — `GET menu` p95 ≤ 200 ms and order create p95 ≤ 500 ms with a small Locust (or k6) script (50 concurrent customers); WS fan-out to 20 courier sockets ≤ 3 s; Lighthouse for customer app. Fix the top bottlenecks found.
4. **Observability**: Sentry for backend and all four apps (release + environment tags, PII scrubbing of phones); structured JSON logs; `/api/v1/health/` used by Docker healthchecks; basic uptime check instructions.
5. **Production deploy** (`infra/docker-compose.prod.yml` + `docs/DEPLOY.md`, in Uzbek and English):
   - Single Ubuntu VPS: nginx (or Caddy) with HTTPS (Let's Encrypt), subdomains `api.`, `app.` (customer), `kuryer.`, `kassa.`, `admin.` — static builds served by nginx, API/WS proxied to Daphne.
   - Services: db (with volume), redis, minio (or external S3), api, worker, beat, bot.
   - Migrations on deploy, zero-downtime-ish restart, rollback steps.
   - Daily `pg_dump` backups to object storage, 14-day retention, and a **tested restore** procedure.
   - GitHub Actions deploy workflow (manual approval) via SSH.
6. **Operator docs** in Uzbek: `docs/QOLLANMA_KASSIR.md` (kassir), `docs/QOLLANMA_KURYER.md` (kuryer), `docs/QOLLANMA_ADMIN.md` (admin) — short, with screenshots from `docs/screenshots/`.
7. **Launch checklist** `docs/LAUNCH_CHECKLIST.md`: real menu and photos loaded, zones drawn on the real map, working hours, staff and PINs created, printers tested, POS kiosk shortcut, Telegram chat linked, SMS provider approved, maps key restricted, fiscal requirements confirmed (see `docs/FISCAL.md`), privacy policy and terms pages in the customer app, backups verified, demo/seed users removed.
8. Close or explicitly defer every open issue from `docs/PROGRESS.md` (deferred ones go to `docs/BACKLOG.md` with a reason).

## Acceptance criteria
- [ ] The golden scenario E2E passes locally and in CI from a clean database.
- [ ] `python manage.py check --deploy` has no warnings; security headers verified with a test.
- [ ] Load test results meet SPEC §9 and are saved in `docs/PERFORMANCE.md`.
- [ ] Following `docs/DEPLOY.md` on a fresh VPS gives working HTTPS for all five subdomains (I will run it; make it copy-paste exact).
- [ ] A backup restore into a fresh database succeeds and is documented with the commands.
- [ ] Operator guides and the launch checklist exist.
- [ ] `docs/PROGRESS.md` has no open items without an owner/phase.

## Verify
```
make up && make seed
pnpm dlx playwright test e2e/golden.spec.ts
make test && make lint
```

## When done
Append the final entry to `docs/PROGRESS.md` and give me a launch-readiness summary: what is ready, what must be done by a human before going live, and the top 5 risks.
