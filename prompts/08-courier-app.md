# Phase 08 — Courier app (PWA)

You are a senior frontend engineer working in this repo.
Read `CLAUDE.md`, `docs/DESIGN.md` (§4, §6 courier row), `docs/SPEC.md` §2.2 (K1–K6, exact copy), §3 rules 9–10, §7, §11 steps 4–6, and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

## Goal
`frontend/apps/courier`: a dead-simple app a courier can use one-handed outdoors: go online, grab an order, pick it up, deliver, take payment, see how much cash they hold.

## Tasks
1. **Shell**: routes `/login`, `/` (tabs), `/order/:id`, `/account`. Light high-contrast theme per DESIGN.md §6 (darker muted text, 18 px body), primary actions fixed at the bottom of the screen (thumb zone). PWA manifest `Qozon Kuryer`.
2. **Login (K1)** with staff login; persistent session with refresh.
3. **Header (K2)**: availability toggle `Ishdaman` / `Dam olyapman` → `POST courier/status`. While offline, `Bo'sh` tab shows an empty state `Buyurtmalarni ko'rish uchun "Ishdaman" ni yoqing`.
4. **Available orders (K3)**: list with chips, distance (haversine from current position if permission granted, else hidden), `Olaman` with optimistic removal; handle `already_claimed` and `courier_limit` messages; realtime via WS (`order.updated` adds, `order.claimed` removes) + refetch on reconnect; new order → vibration (`navigator.vibrate`) and a short sound if the tab is visible; badge on the tab.
5. **My orders (K4)**: stepper `Oshxonada` → `Yo'lda` → `Yetkazildi`; customer block with `Qo'ng'iroq qilish` (`tel:`), `Xaritada ochish` (deep link to Yandex Maps/Navigator with lat,lng; fallback web link); items; primary button by state (`Tayyorlanmoqda…` disabled → `Oshxonadan oldim` → `Mijozga yetkazdim`).
6. **Payment sheet (K5)**: method chips, split rows, `Mijoz bergan summa` with quick buttons (`Aniq`, `100 000`, `200 000`), live `Qaytim` (red when negative), `Tasdiqlash` disabled until valid; `Idempotency-Key` per attempt; on success → back to list with toast `Yetkazildi! Qo'lingizdagi naqd: 93 000 so'm`.
7. **Location**: while an order is `on_the_way` and the page is visible, send `courier/location` every 15 s (watchPosition, throttled); show a small hint `Joylashuv yuborilmoqda` with a dot. Document in the UI help text that the screen should stay on (Screen Wake Lock API when available).
8. **Account (K6)**: big `Qo'limdagi naqd`, `Bugun: N ta yetkazish`, deliveries and handovers history.
9. **Network resilience**: if a request fails offline, show `Internet yo'q — qayta urinib ko'ring` and keep the screen state; retries are safe because of idempotency keys. (No offline queue for couriers in v1.)
10. **Tests**: Vitest for change calculation and split validation; Playwright E2E: login as `jasur`, go online, claim #101, wait for `ready` (set via API), pick up, deliver with 100 000 cash → `Qaytim: 7 000 so'm`, account shows 93 000.

## Constraints
- One primary action per screen; no hidden gestures for important actions.
- Styling only via `packages/ui` tokens/components.

## Acceptance criteria
- [ ] A new claimable order appears in `Bo'sh` within 3 s of acceptance at the POS, with badge update.
- [ ] Two couriers (two browser contexts) tap `Olaman` together → one gets the order, the other sees `Bu buyurtmani boshqa kuryer oldi`.
- [ ] `Oshxonadan oldim` is disabled until the kitchen marks `Tayyor`.
- [ ] Golden step 6: cash 100 000 → `Qaytim: 7 000 so'm` → `Tasdiqlash` → order delivered, account `93 000 so'm`.
- [ ] While `on_the_way`, the customer tracking page shows the courier dot moving (manual check with Chrome sensors override).
- [ ] Readable and usable at 360 px; all text ≥ 16 px; all tap targets ≥ 48 px.
- [ ] Tests, lint, typecheck pass; screenshots in `docs/screenshots/08-*.png`.

## Verify
```
pnpm --dir frontend --filter courier dev
pnpm --dir frontend --filter courier test && pnpm --dir frontend --filter courier e2e
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest the next phase.
