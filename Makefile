# Qozon task runner (Unix/CI). Windows users without `make`: use the mirror
# PowerShell script `./make.ps1 <target>` (same targets). See CLAUDE.md.

COMPOSE := docker compose -f infra/docker-compose.yml
PY := python
PNPM := pnpm --dir frontend

.DEFAULT_GOAL := help
.PHONY: help up down logs ps migrate seed test test-backend test-frontend \
        lint lint-backend lint-frontend fmt fmt-backend fmt-frontend \
        api-client build-frontend dev-customer dev-courier dev-pos dev-admin

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

# --- Stack ----------------------------------------------------------------
up: ## Build & start the full stack (db, redis, minio, api, worker, beat)
	$(COMPOSE) up -d --build

down: ## Stop the stack
	$(COMPOSE) down

logs: ## Tail stack logs
	$(COMPOSE) logs -f

ps: ## Show stack status
	$(COMPOSE) ps

migrate: ## Apply Django migrations inside the api container
	$(COMPOSE) exec api python manage.py migrate

seed: ## Load demo data (arrives in phase 02)
	@echo "seed: demo data is added in phase 02 (menu, zones, staff)."

# --- Tests ----------------------------------------------------------------
test: test-backend test-frontend ## Run backend + frontend tests

test-backend: ## pytest (run from an activated backend venv)
	cd backend && $(PY) -m pytest

test-frontend: ## vitest across the workspace
	$(PNPM) -r test

# --- Lint / format --------------------------------------------------------
lint: lint-backend lint-frontend ## Lint backend + frontend

lint-backend:
	cd backend && ruff check .

lint-frontend:
	$(PNPM) -r lint && $(PNPM) -r typecheck

fmt: fmt-backend fmt-frontend ## Auto-format backend + frontend

fmt-backend:
	cd backend && ruff check --fix . && ruff format .

fmt-frontend:
	$(PNPM) format

# --- Frontend helpers -----------------------------------------------------
api-client: ## Regenerate the typed API client from the running backend schema
	$(PNPM) --filter @qozon/api generate

build-frontend: ## Build all four apps
	$(PNPM) -r build

dev-customer: ## Run the customer app (5173)
	$(PNPM) dev:customer

dev-courier: ## Run the courier app (5174)
	$(PNPM) dev:courier

dev-pos: ## Run the POS app (5175)
	$(PNPM) dev:pos

dev-admin: ## Run the admin app (5176)
	$(PNPM) dev:admin
