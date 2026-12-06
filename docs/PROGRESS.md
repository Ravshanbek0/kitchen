# Qozon — progress log

The bridge between Claude Code sessions. Each phase appends an entry here:
what changed, how to verify it, and known gaps. Read this before starting any phase.

<!-- Newest entries on top. Template:
## Phase NN — <name> — <YYYY-MM-DD>
**Changed:** …
**Verify:** `…`
**Known gaps:** …
-->

## Phase 00 — Bootstrap — 2026-12-06
- Status: **done**

**Changed**
- **Backend** (`backend/`): Django 5.2 project `config` with split settings
  `base/dev/prod/test` (django-environ, repo-root `.env`). Eleven empty business
  apps under `apps/` (`accounts restaurant menu delivery promo orders payments
  pos notifications sync reports`) plus a `core` app. `core` ships:
  `BaseModel` (UUIDv7 `id` via `uuid6.uuid7` + `created_at`/`updated_at`),
  `DomainError` + a `{code, message, details}` DRF exception handler,
  `HealthView` (`GET /api/v1/health/` → `{status, db, redis}`, 200/503), and
  `PingConsumer` (`/ws/ping/` echo). DRF + drf-spectacular at `/api/schema/`
  and `/api/docs/`. Channels/Daphne ASGI (`config.asgi`), Celery app
  (`config.celery`) with a `core.ping` task. pytest + pytest-django +
  pytest-asyncio + factory_boy; ruff lint+format. `backend/Dockerfile`.
- **Frontend** (`frontend/`): pnpm workspace. Packages `@qozon/config`
  (shared tsconfig/eslint/prettier/vite base), `@qozon/ui` (tokens.css +
  `Button`), `@qozon/api` (hand-written `getHealth`/`openSocket`, generate
  script for later), `@qozon/i18n` (`formatSom`, date helpers, i18next uz/ru,
  5 passing tests). Apps `customer:5173`, `courier:5174`, `pos:5175`,
  `admin:5176` (Vite + React 19 + TS, React Router, TanStack Query, i18next)
  each render `Qozon · <app>` with the live health status; Vite proxies `/api`
  and `/ws` to the backend.
- **Infra** (`infra/docker-compose.yml`): `db` (postgres:16), `redis` (redis:7),
  `minio` + one-shot bucket creation, `api` (Daphne), `worker`, `beat`;
  healthchecks and named volumes. Root `.env.example` documents every variable.
- **Quality/CI**: root `Makefile` + Windows `make.ps1` (same targets);
  `.pre-commit-config.yaml` (ruff, prettier, eslint); GitHub Actions
  `.github/workflows/ci.yml` with a backend job (postgres+redis services, ruff,
  pytest) and a frontend job (pnpm install, lint, typecheck, vitest, build all).
- **Docs**: filled `PROGRESS.md`, `DECISIONS.md` (4 ADRs), added
  `ARCHITECTURE.md` (mermaid), filled CLAUDE.md **Commands**.

**Verify**
```
cp .env.example .env
# backend
cd backend && py -3.12 -m venv .venv && .venv/Scripts/python -m pip install -e ".[dev]"
.venv/Scripts/ruff check . && .venv/Scripts/python -m pytest        # ruff clean, 6 passed
.venv/Scripts/python manage.py check                                 # no issues
# frontend
cd ../frontend && pnpm install
pnpm -r test && pnpm -r typecheck && pnpm -r lint && pnpm -r build    # formatSom 5/5; 4 apps build
# infra (needs Docker Desktop running)
docker compose -f infra/docker-compose.yml config                     # validates OK
make up && make migrate && curl -s localhost:8000/api/v1/health/      # -> {"status":"ok","db":true,"redis":true}
```

**What passed in this environment (Windows 10)**
- Backend: `ruff check`/`format --check` clean, `manage.py check` clean,
  migrations clean, OpenAPI schema generates (includes `/api/v1/health/`),
  `pytest` → 6 passed (health, ws echo, celery ping, DomainError envelope).
- Frontend: `pnpm install` (exit 0), `formatSom` tests 5/5, typecheck, lint,
  and `pnpm -r build` for all four apps — all green. prettier clean.
- Infra: `docker compose config` validates the compose file.

**Known gaps**
- **Docker Desktop daemon was not running here**, so `make up`/`make migrate`
  and the live `curl` health check + Swagger UI + a real `/ws/ping/` round-trip
  over the running stack were **not** executed. The compose file is validated
  with `docker compose config`; run the live `Verify` block once Docker is up.
- No business models yet (phase 02). `apps/*/models.py` are intentionally empty.
- `@qozon/api` is a placeholder; the typed client is generated from the backend
  schema starting in phase 04 (`make api-client`).
- `make seed` is a stub until phase 02.
- MinIO/django-storages env vars are documented in `.env.example` but not yet
  wired into Django (files phase).

**Next:** phase 01 — design system (`prompts/01-design-system.md`): build out
`packages/ui` components + the `/styleguide` page per docs/DESIGN.md.
