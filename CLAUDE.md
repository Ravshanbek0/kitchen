# Qozon — project memory for Claude Code

## What we are building
A food ordering and delivery system for **one restaurant (oshxona)**, Yandex Eats style. One Django backend, four React front-ends:
1. `customer` — PWA: browse menu, order delivery or takeaway, track the order live.
2. `courier` — PWA: go online, claim orders, pick up, deliver, take payment, see own cash.
3. `pos` — touch kassa (PWA in Chrome kiosk mode): accept online orders, dine-in / takeaway sales, payments, receipts, shift, kitchen display at `/kitchen`.
4. `admin` — web panel: menu, stop-list, zones, staff, orders, customers, promos, reports, settings.

Specification: `docs/SPEC.md` (source of truth). Design system: `docs/DESIGN.md`. Progress log: `docs/PROGRESS.md`. Decisions: `docs/DECISIONS.md`.

## Stack (fixed — change only by writing a record in docs/DECISIONS.md first)
| Layer | Choice |
|---|---|
| Backend | Python 3.12, Django 5.2 LTS, Django REST Framework, drf-spectacular (OpenAPI), django-environ, psycopg 3 |
| DB / cache | PostgreSQL 16, Redis 7 |
| Realtime | Django Channels + channels-redis, served by Daphne (ASGI) |
| Jobs | Celery + Redis (notifications, scheduled reports) |
| Auth | djangorestframework-simplejwt; customer phone OTP; staff login/password; POS PIN on a registered device |
| Geo | shapely for point-in-polygon; polygons stored as GeoJSON in JSONB |
| Telegram | aiogram 3 bot as a Django management command (`runbot`) |
| Files | django-storages + S3-compatible storage (MinIO locally), Pillow thumbnails |
| Backend quality | pytest, pytest-django, factory_boy, ruff (lint + format) |
| Frontend | React 19 + TypeScript + Vite, pnpm workspaces |
| Styling | Plain CSS: CSS Modules + design tokens (CSS custom properties). No Tailwind, no UI kits. |
| Data | TanStack Query (server state), Zustand (cart, UI state), react-hook-form + zod (forms) |
| Routing / i18n | React Router 7, i18next (uz default, ru) |
| API client | openapi-typescript + openapi-fetch, generated from the backend schema into `packages/api` |
| PWA / offline | vite-plugin-pwa (Workbox); Dexie (IndexedDB) for POS offline |
| Maps | Yandex Maps JS API (customer, courier) behind a `MapProvider` interface; Leaflet + leaflet-geoman for the admin zone editor |
| Icons | lucide-react |
| Frontend quality | Vitest + Testing Library, Playwright (E2E), ESLint, Prettier |
| Infra | Docker Compose (db, redis, minio, api, worker, beat, bot, nginx), GitHub Actions CI, Sentry |

## Repo layout
```
backend/
  config/                 settings (base/dev/prod), urls, asgi, celery
  apps/
    accounts/  restaurant/  menu/  delivery/  promo/
    orders/    payments/    pos/   notifications/  sync/  reports/
  conftest.py  pyproject.toml
frontend/
  apps/customer/  apps/courier/  apps/pos/  apps/admin/
  packages/ui/        tokens.css, components, ornament.svg
  packages/api/       generated OpenAPI types + typed fetch client + ws client
  packages/i18n/      uz.json, ru.json, formatSom(), date helpers
  packages/config/    shared tsconfig, eslint, vite presets
infra/                docker-compose.yml, docker-compose.prod.yml, nginx/, ci/
docs/                 SPEC.md, DESIGN.md, PROGRESS.md, DECISIONS.md, ARCHITECTURE.md
```

## Commands

Two task runners expose the same targets: **`make <target>`** on Linux/CI, and
**`./make.ps1 <target>`** on Windows (no `make` needed). Backend commands assume
the venv at `backend/.venv` is active (or use `backend/.venv/Scripts/python.exe`
directly on Windows). See docs/DECISIONS.md.

**First-time setup**
- Copy env: `cp .env.example .env`
- Backend venv: `cd backend && py -3.12 -m venv .venv && .venv/Scripts/python -m pip install -e ".[dev]"`
- Frontend deps: `cd frontend && pnpm install`
- (optional) Git hooks: `pip install pre-commit && pre-commit install`

**Everyday**
| Task | `make` | `./make.ps1` | raw |
|---|---|---|---|
| Start stack (db, redis, minio, api, worker, beat) | `make up` | `./make.ps1 up` | `docker compose -f infra/docker-compose.yml up -d --build` |
| Stop stack | `make down` | `./make.ps1 down` | `docker compose -f infra/docker-compose.yml down` |
| Apply migrations | `make migrate` | `./make.ps1 migrate` | `docker compose -f infra/docker-compose.yml exec api python manage.py migrate` |
| Seed demo data | `make seed` | `./make.ps1 seed` | _(phase 02)_ |
| All tests | `make test` | `./make.ps1 test` | see rows below |
| Backend tests | `make test-backend` | `./make.ps1 test-backend` | `cd backend && python -m pytest` |
| Frontend tests | `make test-frontend` | `./make.ps1 test-frontend` | `pnpm --dir frontend -r test` |
| Lint (ruff + eslint + tsc) | `make lint` | `./make.ps1 lint` | `cd backend && ruff check .` · `pnpm --dir frontend -r lint && pnpm --dir frontend -r typecheck` |
| Format (ruff + prettier) | `make fmt` | `./make.ps1 fmt` | `cd backend && ruff format .` · `pnpm --dir frontend format` |
| Regenerate API client | `make api-client` | `./make.ps1 api-client` | `pnpm --dir frontend --filter @qozon/api generate` (backend must be running) |
| Build all apps | `make build-frontend` | `./make.ps1 build-frontend` | `pnpm --dir frontend -r build` |
| Run one app in dev | `make dev-customer` (`-courier`/`-pos`/`-admin`) | `./make.ps1 dev-customer` | `pnpm --dir frontend dev:customer` |

- Health check: `curl localhost:8000/api/v1/health/` → `{"status":"ok","db":true,"redis":true}`
- API docs (Swagger UI): http://localhost:8000/api/docs/
- Dev app URLs: customer http://localhost:5173 · courier :5174 · pos :5175 · admin :5176

## Rules

### Money and data
- Money is integer so'm (`BigIntegerField` / TS `number` of whole so'm). Never floats. Percent results round half-up to the nearest 100 so'm.
- Order lines store name, unit price and modifiers as a snapshot. History never changes when the menu changes.
- Primary keys are UUIDv7. Human order numbers `#N` are separate, sequential per business day, start at 101.
- Balances (courier cash, shift cash) are computed from ledger rows. Never store or edit a balance field.
- Every business table has `restaurant` FK even though v1 has one restaurant.

### Orders and integrity
- All status changes go through one service (`orders/services/transitions.py`) that checks the state machine in SPEC §4, writes `OrderStatusLog` and emits events. Views never set `status` directly.
- Use `transaction.atomic()` + `select_for_update()` for claim, accept, pay and any multi-row change.
- Write endpoints used by apps accept `Idempotency-Key`; a replay returns the first response and changes nothing.
- Domain errors use the error codes in SPEC §6 with Uzbek messages.

### Frontend
- All UI strings come from `packages/i18n`. Uzbek copy must match docs/SPEC.md exactly.
- Use the generated API client only — no hand-written fetch URLs.
- Style only with tokens from `packages/ui/src/tokens.css`; no raw hex colours or pixel font sizes in app code.
- Follow docs/DESIGN.md: one primary button per screen, tap targets ≥ `--tap`, every state in words, skeleton + empty + error states for every list.
- Money is always rendered with `formatSom()` / `<Money>`.

### Workflow
- Before coding: read `docs/PROGRESS.md`, then propose a short plan (files, migrations, tests) and wait for approval.
- Write tests together with domain code. Keep CI green. Do not mark a phase done with failing tests.
- After finishing: append to `docs/PROGRESS.md` (what changed, how to verify, known gaps) and suggest the next phase.
- Ask before adding a dependency that is not in the stack table.
- External services (SMS, maps, payments, fiscal, Telegram) live behind interfaces with a fake/console implementation for dev and tests. Read the provider's current official docs before implementing the real adapter; never invent endpoints.
- Never commit secrets. `.env.example` lists every variable.
