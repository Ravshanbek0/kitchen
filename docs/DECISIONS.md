# Qozon — decision log

Record every deviation from the fixed stack (CLAUDE.md) or the spec (docs/SPEC.md)
here *before* making it. One short record per decision.

<!-- Template:
## YYYY-MM-DD — <title>
**Context:** why this came up
**Decision:** what we chose
**Alternatives considered:** …
**Consequences:** …
-->

## 2026-12-06 — UUIDv7 primary keys via the `uuid6` package
**Context:** CLAUDE.md requires UUIDv7 primary keys on every business table. We
target Python 3.12, whose stdlib `uuid` module has no `uuid7()` (added in
3.14). The bootstrap prompt allows "the `uuid6` package or Python stdlib if
available".
**Decision:** Depend on `uuid6` (which provides `uuid7()`) and wrap it in
`core.models.uuid7_pk`, used as the default for `BaseModel.id`.
**Alternatives considered:** Pin Python 3.14 to use stdlib `uuid.uuid7()` —
rejected, 3.12 is the fixed stack version and has the widest wheel support.
**Consequences:** One extra, tiny, pure-Python dependency. When the project
eventually moves to Python 3.14+, `uuid7_pk` can switch to the stdlib with no
schema change.

## 2026-12-06 — Task runner: Makefile + `make.ps1` (not just/only-make)
**Context:** The prompt asks for a `Makefile` (or `justfile`) with `up`,
`down`, `test`, `lint`, `fmt`, `migrate`, `seed`, `api-client`, `dev-<app>`.
The primary dev machine is Windows 10, where neither `make` nor `just` is
installed, while CI runs on Linux where `make` is available.
**Decision:** Ship a root `Makefile` (used on CI/Unix) **and** a mirror
PowerShell script `make.ps1` exposing the same targets for Windows
(`./make.ps1 up`). Both delegate to the same underlying `docker compose`,
`pnpm` and `pytest`/`ruff` commands. Frontend shortcuts also exist as pnpm
scripts in `frontend/package.json`.
**Alternatives considered:** `justfile` (requires installing `just`); a root
`package.json` with scripts (conflicts with the pnpm workspace rooted at
`frontend/`).
**Consequences:** Two task files to keep in sync; CLAUDE.md documents both.

## 2026-12-06 — Tests default to SQLite in-memory; CI uses Postgres
**Context:** The suite should run on a laptop with nothing else started, while
still exercising Postgres in CI.
**Decision:** `config.settings.test` defaults `DATABASE_URL` to
`sqlite://:memory:`, uses the in-memory channel layer and eager Celery, and
reads `TEST_DATABASE_URL` when set. CI sets `TEST_DATABASE_URL` to the
Postgres service. The Redis health probe is patched in unit tests.
**Alternatives considered:** Require a running Postgres/Redis for all tests —
rejected as too heavy for quick local runs.
**Consequences:** Local `pytest` never touches external services; migrations
are still validated against Postgres in CI. Any Postgres-only SQL added later
must be covered by a CI-only test.

## 2026-12-06 — pnpm build-script allowlist (`allowBuilds`)
**Context:** pnpm 12 refuses to run dependency install scripts unless
allowlisted, and esbuild (used by Vite/Vitest) needs its install script.
**Decision:** Allow `esbuild` via `allowBuilds` in
`frontend/pnpm-workspace.yaml` so `pnpm install` is non-interactive and exits
0 in CI.
**Consequences:** New dependencies with build scripts must be added to
`allowBuilds` deliberately — a small supply-chain safety gate.
