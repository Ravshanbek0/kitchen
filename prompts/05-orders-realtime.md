# Phase 05 — Orders, state machine, courier claim, realtime

You are a senior Django engineer working in this repo. This is the most important backend phase — be strict about correctness.
Read `CLAUDE.md`, `docs/SPEC.md` §3 (all rules), §4 (state machine and table), §6 (customer, courier, pos order endpoints), §7, §11 steps 1–6 and 9, and `docs/PROGRESS.md` first.
Start in plan mode: show the service layer design (functions, locks, events) and wait for my OK.

## Goal
Orders can be created by customers and by the POS, move through the state machine only along allowed transitions, couriers claim them atomically, and every change is pushed in real time to the right people.

## Tasks
1. **Pricing service** `orders/services/pricing.py`: given cart lines `{menu_item_id, qty, modifier_ids, comment}`, order type, address point, promo code → validated lines with snapshots, `subtotal`, `discount`, `delivery_fee`, `service_fee` (dine-in only, `percent_of`), `total`. Validates: items/modifiers available (409 `item_unavailable` listing names), required groups and min/max select, zone and min order (`out_of_zone`, `below_min_order`), restaurant open for `source=app` (`restaurant_closed`), promo rules.
2. **Create order** `POST orders` (customer, `Idempotency-Key` required): delivery or takeaway, address snapshot, phone, payment method expected, comment → status `new`, number via `next_number`, ETA range. Returns the full order.
3. **Transition service** `orders/services/transitions.py`: one function `transition(order, to, by, **data)` implementing the SPEC §4 table (who may do what, preconditions, timestamps, `promised_at`, `OrderStatusLog`), raising `invalid_transition` (409) otherwise. All side effects (events, notifications hooks, kitchen print flag) are dispatched with `transaction.on_commit`.
4. **Endpoints**
   - Customer: `GET orders` (own, active first), `GET orders/{id}`, `POST orders/{id}/cancel` (only `new`), `POST orders/{id}/reorder` (returns available lines + `unavailable` names).
   - POS: `GET pos/orders?status=`, `POST pos/orders/{id}/accept {prep_minutes}`, `POST pos/orders/{id}/cancel {reason}`, `POST pos/orders/{id}/ready`, `POST pos/orders` (dine-in/takeaway created as `cooking`; dine-in bill stays open: `PATCH pos/orders/{id}` adds/removes lines, `POST …/send-to-kitchen` marks unsent lines), `POST pos/orders/{id}/complete` (requires paid — payment endpoints come in phase 06; for now guard with `payment_mismatch`).
   - Courier: `POST courier/status {online}`, `GET courier/orders/available`, `GET courier/orders/mine`, `POST courier/orders/{id}/claim`, `POST courier/orders/{id}/pickup` (only when `ready`), `POST courier/location {lat,lng}` (only while having an `on_the_way` order; throttled to 1 per 10 s).
   - Manager: `POST admin/orders/{id}/reassign {courier_id|null}` (before `on_the_way`).
5. **Claim** with `select_for_update` on the order row and a count of the courier's active orders: errors `already_claimed` (409, message `Bu buyurtmani boshqa kuryer oldi`) and `courier_limit` (409, `Avval joriy buyurtmalarni yetkazing`); offline courier → 403.
6. **Realtime events** per SPEC §7: `order.created` → `staff`; `order.updated` → `staff`, `order_{id}`, assigned `courier_{id}`; when an order becomes claimable (`cooking` delivery without courier) → `couriers_online` gets `order.updated`; on claim → `order.claimed` to `couriers_online`; `courier.location` → `order_{id}`. Customer sockets may subscribe only to their own orders.
7. **Notification hooks**: a `notify(event, order)` function that later phases (11) implement; for now it records calls (useful in tests).
8. **Idempotency** middleware/decorator storing `IdempotencyRecord` for: create order, accept, claim, pickup, cancel.

## Constraints
- Views stay thin: validation in serializers, logic in services.
- No direct `order.status = …` outside `transitions.py` (add a test that greps for it or a model-level guard).
- Payments and courier cash are phase 06 — leave clear TODO hooks, don't half-build them.

## Acceptance criteria (use golden scenario numbers)
- [ ] Nodirbek orders Osh + Somsa×2 + Coca-Cola 1L in `Markaz` → 201, `#101`, subtotal 83 000, delivery 10 000, total 93 000, status `new`; same request with the same `Idempotency-Key` → same order, no new row.
- [ ] Osh with Qazi → line total 60 000; Lag'mon without `Hajmi` → 400 naming the group; three Osh extras → 400 (max 2).
- [ ] With `QOZON10`: discount 8 300, total 84 700 (discount not applied to delivery).
- [ ] Order containing Manti while Manti unavailable → 409 `item_unavailable`.
- [ ] Accept with 25 min → `cooking`, `promised_at = accepted_at + 40 min`; accepting again → 409 `invalid_transition`; status log has 2 rows.
- [ ] Two couriers claim concurrently (two DB connections/threads) → exactly one 200, one 409 `already_claimed`.
- [ ] `pickup` while `cooking` → 409; after `ready` → `on_the_way`.
- [ ] Customer cancels `#101` while `new` → ok; after `cooking` → 409.
- [ ] Dine-in POS order Stol 4: Lag'mon (Oddiy) + Choy → subtotal 43 000, service 4 300, total 47 300, status `cooking`.
- [ ] Channels tests: creating an order sends `order.created` to a `staff` socket within the test; a customer socket cannot subscribe to someone else's order.
- [ ] All tests and lint pass; coverage of `orders/services` ≥ 90 %.

## Verify
```
make test
make seed && python manage.py shell -c "..."   # or use /api/docs to walk steps 1–5 of the golden scenario
```

## When done
`make api-client`. Append to `docs/PROGRESS.md`, summarise, suggest phase 06.
