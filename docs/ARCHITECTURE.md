# Qozon — Architecture

One Django backend serves four React PWAs over a versioned REST API
(`/api/v1/`) plus WebSockets (`/ws/...`). PostgreSQL is the system of record;
Redis backs the channel layer, the Celery broker and caching; MinIO (S3) holds
media. Everything runs under Docker Compose in development.

## Component diagram

```mermaid
flowchart TB
    subgraph Clients["Front-ends (React 19 + TS, Vite)"]
        C["customer :5173<br/>PWA"]
        K["courier :5174<br/>PWA"]
        P["pos :5175<br/>+ /kitchen"]
        A["admin :5176<br/>web panel"]
    end

    subgraph Edge["Edge"]
        N["nginx<br/>(prod reverse proxy)"]
    end

    subgraph Backend["Django backend (ASGI)"]
        API["Daphne<br/>DRF + Channels<br/>/api/v1, /ws, /api/docs"]
        W["Celery worker"]
        B["Celery beat"]
    end

    subgraph Data["Infrastructure"]
        PG[("PostgreSQL 16")]
        RD[("Redis 7<br/>channels · broker · cache")]
        S3[("MinIO / S3<br/>media")]
    end

    C -- "HTTP + WS" --> N
    K -- "HTTP + WS" --> N
    P -- "HTTP + WS" --> N
    A -- "HTTP + WS" --> N
    N --> API

    API -- "ORM" --> PG
    API -- "channel layer / cache" --> RD
    API -- "enqueue tasks" --> RD
    API -- "media" --> S3
    W -- "consume tasks" --> RD
    B -- "schedule" --> RD
    W -- "ORM" --> PG

    extSMS["SMS gateway"]:::ext
    extPay["Payment / fiscal"]:::ext
    extTG["Telegram bot"]:::ext
    extMap["Yandex Maps"]:::ext

    W -. "behind interfaces (fake in dev)" .-> extSMS
    API -. "behind interfaces" .-> extPay
    API -. "aiogram runbot" .-> extTG
    C -. "JS API" .-> extMap

    classDef ext fill:#eee,stroke:#999,stroke-dasharray:4 3,color:#333;
```

> In local dev the Vite dev servers proxy `/api` and `/ws` directly to Daphne
> on `:8000` (no nginx). nginx is introduced in the deploy phase.

## Backend module layout

```
backend/
  config/            settings (base/dev/prod/test), urls, asgi, wsgi, celery, routing
  core/              BaseModel (UUIDv7 + timestamps), DomainError + exception handler,
                     HealthView (/api/v1/health/), PingConsumer (/ws/ping/)
  apps/
    accounts restaurant menu delivery promo
    orders payments pos notifications sync reports   # empty until phase 02
```

## Request paths (phase 00)

| Path | Handler | Purpose |
|---|---|---|
| `GET /api/v1/health/` | `core.views.HealthView` | `{status, db, redis}` (200 when both up, else 503) |
| `GET /api/schema/` | drf-spectacular | OpenAPI schema |
| `GET /api/docs/` | drf-spectacular | Swagger UI |
| `WS /ws/ping/` | `core.consumers.PingConsumer` | echo (connectivity probe) |

## Conventions (see CLAUDE.md for the full rules)

- Money is integer so'm; order lines snapshot name/price/modifiers.
- UUIDv7 PKs; human order numbers are separate and per-business-day.
- All order status changes go through one transition service (phase 05).
- External services (SMS, maps, payments, fiscal, Telegram) sit behind
  interfaces with console/fake implementations in dev and tests.
