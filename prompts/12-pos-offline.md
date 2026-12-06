# Phase 12 — POS offline mode

You are a senior engineer experienced with offline-first web apps, working in this repo.
Read `CLAUDE.md`, `docs/SPEC.md` §3 rules 12 and 14, §8 (all), §11 (offline extension), and `docs/PROGRESS.md` first (especially the `posApi` repository layer from phase 09).
Start in plan mode: storage schema, outbox format, sync algorithm, conflict cases. Wait for my OK.

## Goal
When the internet drops, the counter keeps working: dine-in and takeaway sales, kitchen tickets and payments are saved locally and sync automatically and safely when the connection returns. Nothing is lost and nothing is counted twice.

## Tasks
1. **Local store** (Dexie / IndexedDB): menu snapshot, settings, tables, open shift, local orders, local payments, `outbox` `{id, kind, payload, idempotency_key, created_at, attempts, last_error}`, `meta` (device code `K1`, local sequence, last sync time).
2. **Menu snapshot sync**: `GET sync/menu?since=` (backend) returns changed menu rows + availability; POS refreshes every 60 s online and on `menu.updated`.
3. **Offline creation**: when offline (or a request fails with a network error), `posApi` creates orders/payments locally with client UUIDv7 ids and local number `K1-<seq>`; kitchen ticket prints with the local number; tables show the open bill as normal.
4. **Backend `POST sync/push`**: accepts a batch (≤ 200 items); each item processed in its own transaction by kind (`order.create`, `order.update_lines`, `order.send_to_kitchen`, `payment.create`, `order.complete`); idempotent by key (return stored result); assigns `#N` (business date of the item's `created_at`, not the sync time), keeps `local_number`, links to the shift. Unavailable items in offline sales are **accepted** and flagged (`flags: ["sold_while_unavailable"]`) — a cash sale is never rejected. Returns per-item results.
5. **Sync engine** (client): auto on `online` event + every 30 s while items are pending; manual `Hozir yuborish`; exponential backoff; items processed in order per order id; on success replace local ids/numbers in UI; items failing validation 3 times go to a `Xatolar` list visible to the manager with the server message.
6. **UI**: offline banner `Internet yo'q — onlayn buyurtmalar ko'rinmaydi, zal savdosi ishlayapti`; counter `Yuborilmagan savdolar: N` in the rail; last sync time; disable network-only actions (online board, courier handover, shift close) with a hint `Internet kerak`.
7. **Service worker**: precache the app shell and print templates so the POS reloads offline.
8. **Tests**: backend — replaying the same batch twice changes nothing; business date rule; flagged unavailable sale. Frontend — outbox ordering, retry/backoff, id/number replacement. Playwright with `context.setOffline(true)`: the offline extension of the golden scenario.

## Constraints
- The server stays authoritative; the client never edits synced records offline.
- Do not add offline mode to the customer or courier apps.

## Acceptance criteria
- [ ] Offline: sell Somsa × 3 takeaway, `Naqd` 36 000 → ticket `K1-1`, counter `Yuborilmagan savdolar: 1`, POS page reload while offline still works and still shows the counter.
- [ ] Back online → counter 0 within 30 s; server order has a `#N` number and `local_number = "K1-1"`; today's report revenue `176 300 so'm`, cash `129 000 so'm`.
- [ ] Sending the same batch again → identical responses, no new rows (test).
- [ ] Business date follows the sale's `created_at`, not the sync time: a sale created offline at 02:00 on 7 December and synced at 09:00 gets business date 6 December (05:00 rule); a sale created at 06:00 gets 7 December (tests).
- [ ] Network-only buttons are disabled offline with `Internet kerak`.
- [ ] Tests, lint, typecheck pass.

## Verify
```
make test
pnpm --dir frontend --filter pos e2e -- --grep offline
```
Manual: Chrome DevTools → Network → Offline, run the scenario, go back online.

## When done
Append to `docs/PROGRESS.md`, summarise, suggest phase 13.
