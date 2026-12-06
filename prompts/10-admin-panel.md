# Phase 10 — Admin panel and reports

You are a senior full-stack engineer working in this repo.
Read `CLAUDE.md`, `docs/DESIGN.md` (§4, §6 admin row), `docs/SPEC.md` §2.4 (all), §6 (admin, reports), §11 steps 9–10, and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

## Goal
`frontend/apps/admin`: managers run the restaurant from here — menu and stop-list, zones on a map, staff and devices, promos, live orders, customers — and see clear reports they can export. Backend report endpoints are part of this phase.

## Tasks
1. **Shell**: sidebar with the sections from SPEC §2.4, top bar with restaurant open/closed switch (`Hozir yopiq` override) and user menu. Light theme, denser tables (14 px) but same tokens and buttons. Staff login; only `manager`/`admin` roles (admin-only sections: `Sozlamalar`, roles in `Xodimlar`).
2. **Bosh sahifa**: KPI cards (today revenue, orders, average check, average delivery minutes), live orders by status (realtime), top 5 dishes today, couriers online. Backend `GET dashboard`.
3. **Buyurtmalar**: table with filters (date range, status, type, courier, payment method), search by number/phone, detail drawer with lines, payments, status log; manager actions cancel (reason) and reassign courier.
4. **Menyu**: categories with drag-to-reorder; item form (uz/ru names and descriptions, price, category, popular, prep minutes, photo upload with square crop preview); modifier groups editor (min/max, attach to items) and modifiers. Validation messages in Uzbek.
5. **Stop-list**: one fast screen: search + toggles for every item and modifier, grouped by category; changes save instantly with optimistic UI and toast `Saqlandi`.
6. **Yetkazish zonalari**: Leaflet + leaflet-geoman map to draw/edit polygons (tile layer configurable via env; note tile provider terms in DECISIONS.md), side form per zone (`Yetkazish narxi`, `Minimal buyurtma`, `Yo'l vaqti (daq)`, colour, active). Overlap warning.
7. **Xodimlar**: create/edit/disable staff, role, password reset, PIN set; POS devices: register (show token once with copy button), revoke.
8. **Mijozlar**: list (name, phone, orders count, total spent, last order) and detail with order history.
9. **Aksiyalar**: banners (image upload, title uz/ru, target, period, order) and promo codes (all fields from SPEC §5, usage counters).
10. **Hisobotlar** (backend `reports` app + UI): date range; sales by day (bar chart), by payment method, by order type, by cashier; top dishes; courier performance (deliveries, average pickup→delivery minutes); cancellations by reason. Every report exports CSV and XLSX (openpyxl) via `?format=`. Use a small chart helper with token colours (no heavy chart library unless approved — propose one in the plan if needed).
11. **Sozlamalar**: restaurant info + map point, working hours per weekday, default prep, service fee %, max active orders per courier, max discount without PIN, receipt header/footer, print toggles.
12. **Tests**: backend report calculations (golden numbers), permission tests; Playwright: put Manti on stop-list → verify via API it is unavailable; create a zone polygon; export the daily report.

## Constraints
- All money in tables right-aligned with `<Money>`. Dates `6-dek 2026, 19:05` format via the i18n helper.
- Report queries must use DB aggregation, not Python loops over orders.

## Acceptance criteria
- [ ] After golden steps 1–8, report for today: 2 completed orders (1 delivery, 1 dine-in), revenue `140 300 so'm`, cash `93 000 so'm`, card `47 300 so'm`, average check `70 150 so'm`; CSV and XLSX contain the same numbers.
- [ ] Stop-list toggle on Manti reaches the customer app within 5 s (golden step 9).
- [ ] Drawn zone saved as valid GeoJSON; quote API uses it immediately.
- [ ] Device registration shows the token once; revoking it logs the POS out on next request.
- [ ] Cashier/courier/customer tokens get 403 on every admin endpoint (tests).
- [ ] Tests, lint, typecheck pass; screenshots in `docs/screenshots/10-*.png`.

## Verify
```
pnpm --dir frontend --filter admin dev   # http://localhost:5176, manager / manager123
make test
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest phase 11.
