# Phase 07 — Customer app (PWA)

You are a senior frontend engineer and product designer working in this repo.
Read `CLAUDE.md`, `docs/DESIGN.md` (all), `docs/SPEC.md` §2.1 (C1–C10, every word of UI copy), §3, §7, §11 steps 1, 3, 5, 6, 9, and `docs/PROGRESS.md` first.
Start in plan mode: route map, state (cart store, query keys), components per screen. Wait for my OK.

## Goal
A fast, installable, beautiful ordering app in `frontend/apps/customer` that a first-time user can order from in under a minute, and that shows the order live until it arrives.

## Tasks
1. **App shell**: React Router routes `/` (Menu), `/search`, `/cart`, `/checkout`, `/orders`, `/orders/:id`, `/profile`, `/address`; `BottomNav` with `Menyu`, `Qidiruv`, `Buyurtmalar`, `Profil`; `CartPill` above it when the cart is not empty. PWA via vite-plugin-pwa (manifest with name `Qozon`, theme `#E4572E`, background `#FAF5EC`, icons; app-shell + menu image caching; offline page `Internet yo'q. Ulanishni tekshiring`).
2. **Menu (C1)**: address pill, open/closed chip from `GET restaurant`, search entry, banner carousel (scroll-snap, dots, `Ko'rish`), sticky category chips that highlight the section in view (IntersectionObserver), `Mashhur taomlar` + category sections with `ItemCard`. Ornament divider between sections. Skeletons while loading.
3. **Item sheet (C2)** with modifiers, required-group validation, stepper, comment, live total in the button.
4. **Cart store** (Zustand, persisted to localStorage): lines keyed by item + modifier set + comment; merge identical lines. On menu refetch or `menu.updated`, mark unavailable lines and show `{name} tugab qoldi` with remove action.
5. **Search (C3)**, **Cart (C4)** with delivery quote (calls `delivery/quote` when an address is chosen), min-order hint, `Tozalash`.
6. **Auth (C5)**: login sheet opens only when checkout needs it; tokens stored securely in memory + refresh token in localStorage (document the trade-off in DECISIONS.md); auto refresh; first-login name step.
7. **Address picker (C7)**: `MapProvider` interface in `packages/ui` with a Yandex Maps JS API implementation (key from `VITE_YANDEX_MAPS_KEY`; read the current official docs for loading the API and reverse geocoding; don't guess the API). Fixed centre pin, reverse-geocoded text, zone polygons tinted, out-of-zone state, saved addresses. A `FakeMapProvider` for tests and for running without a key.
8. **Checkout (C6)** exactly as specified, including takeaway mode, payment method, promo, all error codes mapped to the Uzbek messages, `Idempotency-Key` per checkout attempt, and the button `Buyurtma berish · {total}`.
9. **Tracking (C8)**: `StatusRing`, status texts, ETA, courier card with call link, live courier dot on the map during `on_the_way`, cancel while `new`. Live updates via WS ticket + `order_{id}` group; refetch on reconnect and on tab focus.
10. **Orders (C9)** with `Qayta buyurtma`; **Profile (C10)** with addresses and language switch (uz/ru, persists, sends `PATCH me`).
11. **Web push** opt-in after the first order (`Buyurtma holatini bildirishnoma orqali kuzatasizmi?`) — subscription endpoint is wired in phase 11; for now store the permission choice and keep the UI ready behind a flag.
12. **Tests**: Vitest for cart math and line merging, checkout error mapping; Playwright E2E with the API running and seed data: golden scenario step 1 (place #101 and land on tracking), stop-list case (Manti shows `Tugadi`).

## Constraints
- Only tokens and `packages/ui` components for styling; add new shared components to `packages/ui`, not to the app.
- Mobile first: perfect at 360 px; on desktop, a centred 480 px column on cream background.
- Never compute prices on the client for submission — display totals from the server quote/order; local math only for instant UI feedback.

## Acceptance criteria
- [ ] Golden step 1 in the browser: cart pill `Savat · 3 · 83 000 so'm`, checkout shows `Yetkazib berish 10 000 so'm`, `Jami 93 000 so'm`; after `Buyurtma berish` → toast `Buyurtmangiz qabul qilindi`, tracking page `#101`, text `Oshxona tasdiqlashini kutyapmiz`.
- [ ] When the cashier accepts in another tab (or via API), tracking switches to `Tayyorlanmoqda` and shows `Taxminan HH:MM da` within 3 s without reload.
- [ ] Cart with only Osh (45 000) → `Minimal buyurtma 50 000 so'm. Yana 5 000 so'm qo'shing` and disabled button.
- [ ] Setting Manti unavailable in admin/API → Manti card shows `Tugadi` within 5 s, no `+`.
- [ ] Out-of-zone pin → `Bu hududga yetkazib bermaymiz`, button disabled.
- [ ] Closed restaurant → chip `Yopiq · 10:00 da ochiladi` and checkout shows the closed message.
- [ ] Lighthouse mobile (production build): performance ≥ 85, accessibility ≥ 95, PWA installable.
- [ ] Unit + E2E tests pass; lint and typecheck pass. Screenshots of every screen saved to `docs/screenshots/07-*.png`.

## Verify
```
make up && make seed
pnpm --dir frontend --filter customer dev
pnpm --dir frontend --filter customer test && pnpm --dir frontend --filter customer e2e
```

## When done
Append to `docs/PROGRESS.md` (include known UI gaps), summarise, suggest the next phase.
