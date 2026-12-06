# Phase 06 — Payments, courier cash, POS shifts, X/Z reports

You are a senior Django engineer working in this repo. Money code: be exact and test everything.
Read `CLAUDE.md`, `docs/SPEC.md` §2.2 (K5, K6), §2.3 (P4, P7), §3 rules 1, 10, 11, 13, §11 steps 6–8 and 10, and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

## Goal
Every so'm is accounted for: couriers record payment at delivery, cash they collect sits on their ledger until handed to a cashier, cashiers take split payments at the counter inside an open shift, and shift reports add up.

## Tasks
1. **Payment service** `payments/services.py`:
   - `record_payments(order, parts=[{method, amount, received_amount?}], by, shift=None, courier=None)` in one transaction with the order row locked. Rules: sum of amounts == order total (else 400 `payment_mismatch`); cash part needs `received_amount ≥ amount`, change = difference; only unpaid orders; sets `payment_status = paid`.
   - Cash collected by a courier creates `CourierCashEntry(kind=collected, amount=+cash part)`.
2. **Courier deliver** `POST courier/orders/{id}/deliver {payments: [...]}` (idempotent): records payments (unless already paid online), then transitions `on_the_way → delivered`. Response includes the courier's new cash balance.
   `GET courier/cash` → `{balance, today_deliveries, entries[]}`.
3. **Shifts**
   - `POST pos/shifts/open {opening_cash}` → one open shift per device (409 if exists). `GET pos/shifts/current`.
   - Any POS payment or handover without an open shift → 409 `shift_closed` (`Avval smenani oching`).
   - `GET pos/shifts/current/x-report` → totals by method, by order type, count of orders, cash expected = opening + cash payments + courier handovers − (refunds, none in v1).
   - `POST pos/shifts/{id}/close {counted_cash}` → stores expected, counted, difference; returns the Z-report; shift becomes read-only.
4. **POS payment** `POST pos/orders/{id}/pay {payments}` (idempotent) → payments linked to the open shift; then `complete` for takeaway `ready` / dine-in bills (dine-in completes directly on payment and frees the table).
5. **Courier handover** `POST pos/courier-handover {courier_id, amount}` (cashier/manager): `amount ≤ courier balance` (else 400 `Kuryerda buncha naqd yo'q`), creates `CourierCashEntry(kind=handover, amount=−amount, shift)`; increases shift cash expected.
6. **Discounts at POS**: `discount_percent` or `discount_amount` on POS orders; above `max_discount_percent_without_pin` requires a manager PIN in the request (`X-Manager-Pin`), else 403.
7. **Receipt data** endpoint `GET pos/orders/{id}/receipt` → everything the receipt template needs (SPEC §2.3 Printing), and `GET pos/orders/{id}/kitchen-ticket`.
8. Admin read endpoints: payments list with filters, courier balances list.

## Constraints
- Balances are sums of ledger rows (`aggregate(Sum)`), never stored.
- No refunds or online payments here (phase 11 adds the online provider interface).

## Acceptance criteria (golden scenario numbers)
- [ ] Jasur delivers #101 with `Naqd` amount 93 000, received 100 000 → change 7 000, order `delivered`, `payment_status=paid`, `GET courier/cash` balance 93 000.
- [ ] Deliver with amounts summing to 90 000 → 400 `payment_mismatch`, order unchanged. Replaying a successful deliver with the same key → same response, still one payment.
- [ ] Split: Naqd 50 000 + Karta 43 000 for 93 000 → ok; courier balance increases only by 50 000.
- [ ] POS without open shift → 409 `shift_closed`. Open shift with 200 000.
- [ ] Stol 4 bill 47 300 paid `Plastik` 47 300 → order #102 `completed`, table free.
- [ ] Handover 93 000 from Jasur → Jasur balance 0; handover 1 000 more → 400.
- [ ] X-report: cash payments 0 at counter, handovers 93 000, card 47 300, expected cash 293 000. Close with counted 293 000 → difference 0.
- [ ] 15 % discount by cashier without manager PIN (limit 10 %) → 403; with the manager's PIN `9999` → ok.
- [ ] All tests and lint pass; coverage of `payments` ≥ 90 %.

## Verify
```
make test
```
Then walk golden scenario steps 6–8 in `/api/docs` with the seed users.

## When done
`make api-client`. Append to `docs/PROGRESS.md`, summarise. Tell me that phases 07, 08, 09 and 10 can now run in parallel (separate git worktrees).
