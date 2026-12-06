# Phase 02 — Domain model, admin registration, demo seed

You are a senior Django engineer working in this repo.
Read `CLAUDE.md`, `docs/SPEC.md` §3, §5 and §10, and `docs/PROGRESS.md` first.
Start in plan mode: list models per app, constraints and indexes, and wait for my OK.

## Goal
Every entity from SPEC §5 exists with migrations, database constraints, Django admin registration and factories. `make seed` loads the demo restaurant "Qozon" so every later phase can replay the golden scenario.

## Tasks
1. Models exactly as in SPEC §5, in their apps. Use the base mixin (UUIDv7 id, timestamps) and a `RestaurantScoped` abstract model with `restaurant` FK.
2. Field rules:
   - Money fields `BigIntegerField` with `CheckConstraint(>= 0)`; `price_delta` may be negative (allowed) but `unit_price` and line totals may not.
   - `OrderItem.qty > 0` check constraint.
   - `Order`: unique (`restaurant`, `business_date`, `number`); unique nullable `idempotency_key`; indexes on (`restaurant`, `status`), (`courier`, `status`), (`customer`, `created_at`).
   - Status, type, method, role fields as `TextChoices` matching SPEC values exactly.
   - `DeliveryZone.polygon` JSONB with a validator (valid GeoJSON Polygon, closed ring, ≥ 4 points) using shapely.
   - `PromoCode.code` stored upper-case, unique per restaurant.
3. Domain helpers (pure functions with tests, no views yet):
   - `orders/numbering.py`: `business_date(dt)` (day changes at 05:00 `Asia/Tashkent`) and `next_number(restaurant, business_date)` using a row lock on a per-day counter row (start at 101).
   - `core/money.py`: `percent_of(amount, percent)` rounding half-up to the nearest 100 so'm (`percent_of(43000, 10) == 4300`, `percent_of(83000, 10) == 8300`, `percent_of(12345, 10) == 1200`).
4. Django admin for every model (list display, filters, search, inline OrderItems and status log on Order, inline modifiers on groups).
5. Factories (factory_boy) for every model.
6. `python manage.py seed_demo [--reset]`: loads SPEC §10 exactly (restaurant, hours, settings, categories with emoji, items and prices, modifier groups, zones `Markaz`/`Chekka` with placeholder polygons around central Tashkent, promo `QOZON10`, users and passwords/PINs, device `Kassa-1` code `K1`, tables 1–10). Idempotent: running twice creates no duplicates.
7. `docs/ARCHITECTURE.md`: ER diagram (mermaid) of the main entities.

## Constraints
- No API views yet (phases 03–06). No business logic in `save()` overrides except normalisation (upper-case codes, phone format).
- Passwords/PINs hashed with Django hashers; PINs never stored in plain text.

## Acceptance criteria
- [ ] `make migrate` from an empty DB succeeds; `makemigrations --check` reports no changes.
- [ ] `make seed` twice → same row counts (10 menu items, 5 categories, 2 zones, 10 tables, 7 users).
- [ ] DB rejects an `OrderItem` with `qty = 0` and a duplicate (`restaurant`, `business_date`, `number`) (tests).
- [ ] `next_number` returns 101 for the first order of a day and 102 for the next; two concurrent calls never return the same number (test with threads or two DB connections).
- [ ] `business_date` of 2026-12-07 03:30 Tashkent time is 2026-12-06.
- [ ] `percent_of` tests above pass.
- [ ] Django admin shows Osh with its `Qo'shimchalar` group (Qazi +15 000, Bedana tuxum +5 000).
- [ ] All tests and lint pass.

## Verify
```
make migrate && make seed && make seed
make test
open http://localhost:8000/admin/  (admin / admin123)
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest phase 03.
