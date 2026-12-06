# Phase 04 — Menu, stop-list, delivery zones, promos API

You are a senior Django engineer working in this repo.
Read `CLAUDE.md`, `docs/SPEC.md` §2.1 (C1–C3, C7), §2.4 (Menyu, Stop-list, Zonalar, Aksiyalar, Sozlamalar), §3 rules 4–8, §6, §7 and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

## Goal
Public read APIs serve the menu fast and correctly, the delivery quote decides zone/fee/min order/ETA, promo codes validate, the restaurant reports open/closed, and admins can manage all of it. Stop-list changes reach clients in real time.

## Tasks
1. **Restaurant status** `GET restaurant` → name, phone, address, lat/lng, `is_open`, `opens_at_text` (e.g. `10:00`), `eta_range_min` / `eta_range_max` (default prep + cheapest zone travel, +10). Open = within today's working hours (Asia/Tashkent) and no manual override.
2. **Menu** `GET menu?lang=uz|ru` → categories (sorted) with items (sorted) and modifier groups/modifiers, availability flags, photo URLs (original + 400 px thumbnail). Strong ETag; `304` on match; cached in Redis and invalidated on any menu change. Inactive categories hidden.
3. **Search** inside `GET menu/search?q=` — case-insensitive, matches uz and ru names, handles `o'` / `o‘` / `oʻ` as the same letter (normalise apostrophes), ≥ 2 characters.
4. **Delivery quote** `POST delivery/quote {lat, lng, subtotal}` → `{zone, delivery_fee, min_order, below_min_by, eta_min, eta_max}` or 422 `out_of_zone`. Point-in-polygon with shapely; overlap → lowest fee wins. Polygons cached.
5. **Banners** `GET banners` (active, in period, sorted). **Promo** `POST promo/validate {code, subtotal}` (auth customer) → `{valid, discount, message}` honouring kind, min subtotal, period, total and per-customer limits.
6. **Admin APIs** (manager/admin): CRUD categories (with reorder endpoint), items (multipart photo upload → square crop, thumbnail via Pillow, stored in MinIO), modifier groups (attach/detach items), modifiers, zones (GeoJSON validation), banners, promo codes, tables, working hours, settings. `PATCH menu/availability` bulk: `[{type: item|modifier, id, is_available}]`.
7. **Realtime**: any availability or menu change emits `menu.updated` to group `menu` with the changed ids (on transaction commit).
8. Customer **addresses** CRUD (`addresses`), each saved with the zone it falls in (or rejected `out_of_zone`).

## Constraints
- Read endpoints must not do N+1 queries (assert query counts in tests with `django_assert_max_num_queries`).
- Prices are computed only on the server; clients never send prices.

## Acceptance criteria
- [ ] `GET menu` returns 5 categories, 10 items; Osh has group `Qo'shimchalar` (max 2) with Qazi 15 000 and Bedana tuxum 5 000; Lag'mon has required group `Hajmi`.
- [ ] Second `GET menu` with `If-None-Match` → 304; after setting Manti unavailable → new ETag and `is_available: false`.
- [ ] `GET menu` executes ≤ 6 queries regardless of item count (test with 200 items).
- [ ] Search `lagmon`, `lag'mon` and `LAG‘MON` all find Lag'mon; `сомса` finds Somsa via the ru name.
- [ ] Quote for a point inside `Markaz` with subtotal 83 000 → fee 10 000, min 50 000, `below_min_by` 0; subtotal 45 000 → `below_min_by` 5 000; a point outside both zones → 422 `out_of_zone`.
- [ ] `QOZON10` with subtotal 83 000 → discount 8 300; with 55 000 → invalid, message `Promokod 60 000 so'm dan yuqori buyurtmaga amal qiladi`.
- [ ] At 23:30 Tashkent time `GET restaurant` → `is_open: false`, `opens_at_text: "10:00"` (freeze time in test).
- [ ] Stop-list change produces exactly one `menu.updated` WS event after commit (Channels test).
- [ ] Customer cannot call admin CRUD (403). All tests and lint pass.

## Verify
```
make seed && make test
http :8000/api/v1/menu lang==uz
http POST :8000/api/v1/delivery/quote lat:=41.311 lng:=69.279 subtotal:=83000
```

## When done
Regenerate the OpenAPI schema and `packages/api` types (`make api-client`). Append to `docs/PROGRESS.md`, summarise, suggest phase 05.
