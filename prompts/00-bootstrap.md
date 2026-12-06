# Phase 00 — Bootstrap the monorepo

You are a senior full-stack engineer (Django + React/TypeScript) working in this repo.
Read `CLAUDE.md` and `docs/SPEC.md` §1 first. `docs/PROGRESS.md` does not exist yet — you will create it.
Start in plan mode: propose a short plan (folders, files, tools, CI jobs) and wait for my OK before writing code.

## Goal
An empty repo becomes a working skeleton: one command starts PostgreSQL, Redis, MinIO and the Django API; four Vite React apps start and show a placeholder screen; lint, tests and CI run green. Nothing business-specific yet.

## Tasks
1. **Backend skeleton** in `backend/`:
   - Django 5.2 project `config` with split settings `base.py`, `dev.py`, `prod.py`, `test.py`; django-environ reading `.env`.
   - Empty Django apps from the layout in CLAUDE.md (`accounts`, `restaurant`, `menu`, `delivery`, `promo`, `orders`, `payments`, `pos`, `notifications`, `sync`, `reports`), registered in settings.
   - DRF + drf-spectacular wired: `/api/schema/`, `/api/docs/`; API prefix `/api/v1/`.
   - ASGI with Channels (Daphne), Redis channel layer; a test consumer at `/ws/ping/` that echoes.
   - Celery app with Redis broker and one `ping` task.
   - `GET /api/v1/health/` → `{"status":"ok","db":true,"redis":true}` (checks both).
   - Base model mixin with UUIDv7 `id`, `created_at`, `updated_at` in a `core` module (use the `uuid6` package or Python stdlib if available — record the choice in DECISIONS.md).
   - Standard error format `{code, message, details}` via a DRF exception handler; a `DomainError` base class.
   - pytest + pytest-django + factory_boy configured; ruff config in `pyproject.toml`.
2. **Frontend workspace** in `frontend/` with pnpm workspaces:
   - `apps/customer`, `apps/courier`, `apps/pos`, `apps/admin`: Vite + React 19 + TS, React Router, TanStack Query provider, i18next provider; each renders `Qozon · <app name>` and the health status from the API.
   - `packages/ui` (empty `tokens.css` importable + one `Button`), `packages/api` (placeholder), `packages/i18n` (uz/ru json + `formatSom()` with tests: `formatSom(93000) === "93 000 so'm"`, `formatSom(0) === "0 so'm"`), `packages/config` (shared tsconfig/eslint/prettier/vite base).
   - Dev ports: customer 5173, courier 5174, pos 5175, admin 5176; Vite proxy `/api` and `/ws` to the backend.
3. **Infra** in `infra/`: `docker-compose.yml` with `db` (postgres:16), `redis` (redis:7), `minio` (+ bucket creation), `api` (Daphne), `worker` (Celery), `beat`; healthchecks; named volumes. `.env.example` at repo root with every variable documented.
4. **Quality**: pre-commit (ruff, prettier, eslint), `Makefile` (or `justfile`) with `up`, `down`, `test`, `lint`, `fmt`, `migrate`, `seed`, `api-client`, `dev-<app>`.
5. **CI**: GitHub Actions — backend job (services postgres + redis, ruff, pytest) and frontend job (pnpm install, lint, typecheck, vitest, build all apps).
6. **Docs**: create `docs/PROGRESS.md`, `docs/DECISIONS.md` (ADR format: context, decision, consequences), `docs/ARCHITECTURE.md` (component diagram in mermaid). Fill the **Commands** section of `CLAUDE.md`.

## Constraints
- Only dependencies from the stack table in CLAUDE.md. Ask before anything else.
- No business models yet (phase 02).
- Settings must work both inside Docker and with the API run locally against dockerised db/redis.

## Acceptance criteria
- [ ] `make up` (or documented equivalent) starts all services; `curl localhost:8000/api/v1/health/` returns 200 with `db: true, redis: true`.
- [ ] `/api/docs/` renders Swagger UI.
- [ ] A WebSocket client connected to `/ws/ping/` receives back what it sends.
- [ ] `pnpm -r build` builds all four apps; each app in dev shows its name and `ok` from the health endpoint.
- [ ] `formatSom` tests pass; `make test` and `make lint` pass locally and in CI.
- [ ] `.env.example` contains every variable used; no secrets committed.
- [ ] CLAUDE.md Commands section is filled with real commands.

## Verify
```
cp .env.example .env
make up && make migrate
curl -s localhost:8000/api/v1/health/
make test && make lint
pnpm --dir frontend -r build
```

## When done
Append to `docs/PROGRESS.md`: what was created, how to run it, known gaps. Give me a short summary and suggest phase 01.
