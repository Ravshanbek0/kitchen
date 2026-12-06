# Phase 11 — Notifications and external integrations

You are a senior backend engineer working in this repo.
Read `CLAUDE.md` (rule about external services), `docs/SPEC.md` §4 (side effects column), §7, §9, §12, and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

**Important:** for every external provider below, read its current official documentation before writing the adapter. Do not rely on memory for endpoints, auth or payload formats. If you cannot access the docs, build the interface + fake adapter and leave a clearly marked TODO with what must be confirmed.

## Goal
People get told about what matters (new order, accepted, ready, on the way, delivered) through the right channel, and every external service sits behind an interface with a fake for dev/tests.

## Tasks
1. **Notification dispatcher**: implement `notify(event, order)` from phase 05 as Celery tasks; per event decide recipients and channels (table in `docs/ARCHITECTURE.md`). Failures retry with backoff and never break the order flow.
2. **Web Push** (customer and courier PWAs): VAPID keys in env, `POST push/subscribe` / `DELETE push/subscribe`, pywebpush sender, service-worker handlers that open the right screen on click. Messages (uz/ru by user language), e.g. `Buyurtma #101 tayyorlanmoqda`, `Kuryer yo'lda`, `Yetkazildi. Yoqimli ishtaha!`; couriers: `Yangi buyurtma #101 · 3,2 km`. Turn on the customer opt-in UI from phase 07.
3. **Telegram bot** (aiogram 3, `python manage.py runbot`, separate compose service):
   - Staff linking: admin panel `Xodimlar` → `Telegramni ulash` generates a one-time code; staff sends `/start CODE` to the bot.
   - Admin/manager group chat (chat id in settings): new order card (number, items, total, address, phone) with inline buttons `Qabul qilish (25 daq)` and `Bekor qilish` that call the same transition service (permission checked by linked user); status updates edit the same message.
   - Couriers (linked, online): `Yangi buyurtma #101` with a button opening the courier app.
   - Daily summary at 23:30 Tashkent (Celery beat): revenue, orders by type and method, cancellations, top 3 dishes.
   - Low-friction: bot works with webhooks in prod and polling in dev.
4. **SMS** real adapter for a local provider (e.g. Eskiz) implementing `SmsProvider` — read their current API docs; token refresh handled; sender name/templates may require provider approval (note in README).
5. **Maps** keys and quotas: document Yandex Maps JS API key setup, allowed referrers and the current terms/pricing check in `docs/INTEGRATIONS.md`.
6. **Online payment (optional, behind a flag `ONLINE_PAYMENTS_ENABLED`)**: `PaymentProvider` interface (`create_invoice(order) → redirect/url`, `handle_callback(request)`, `verify(...)`), a `FakePaymentProvider`, and adapters for Click and/or Payme only after reading their current merchant docs (signature checks, idempotent callbacks). Checkout shows `Onlayn to'lov` only when enabled. Paid orders skip the courier payment step.
7. **Fiscal receipts**: `FiscalProvider` interface + `NoopFiscalProvider`. Add `docs/FISCAL.md` explaining that fiscal requirements for restaurants in Uzbekistan must be confirmed with the tax authority or a certified online-kassa provider before launch, and where the adapter plugs in (after POS/courier payment). Do not implement a real fiscal API from memory.
8. `docs/INTEGRATIONS.md`: every provider, env variables, how to get keys, fake vs real switch, what was verified against official docs (with links and the date checked).

## Constraints
- All provider calls happen in Celery tasks or behind timeouts (≤ 5 s); never inside a DB transaction.
- Secrets only via env; `.env.example` updated.

## Acceptance criteria
- [ ] Creating #101 sends one Telegram message to the admin chat (fake transport in tests asserts content: `#101`, `93 000 so'm`).
- [ ] Pressing `Qabul qilish (25 daq)` in Telegram (simulated update in test) moves #101 to `cooking` exactly once even if pressed twice.
- [ ] Customer with a push subscription receives `Buyurtma #101 tayyorlanmoqda` after accept (fake sender asserts payload; manual check on a real Android phone documented).
- [ ] Daily summary task produces the golden numbers (revenue 140 300) for the test day.
- [ ] With `SMS_PROVIDER=console` everything works offline; with the real provider configured, a test SMS can be sent via a management command `send_test_sms +998…`.
- [ ] Online payments hidden when the flag is off; with the fake provider on, a paid order skips K5 in the courier app.
- [ ] Tests and lint pass.

## Verify
```
make test
docker compose up bot worker beat
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest phase 12.
