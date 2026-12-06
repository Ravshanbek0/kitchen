# Phase 09 — POS (kassa) and Kitchen display

You are a senior frontend engineer specialising in touch interfaces, working in this repo.
Read `CLAUDE.md`, `docs/DESIGN.md` (§2 dark theme, §4, §6 POS and Kitchen rows), `docs/SPEC.md` §2.3 (P1–P7 and Printing, exact copy), §3, §4, §11 steps 2, 3, 5, 7, 8, and `docs/PROGRESS.md` first.
Start in plan mode: layout grid, routes, state, printing approach. Wait for my OK.

## Goal
`frontend/apps/pos`: a dark, touch-first kassa that runs full-screen in Chrome kiosk mode on a Windows touchscreen, where the cashier accepts online orders, rings up dine-in and takeaway sales, takes payments, prints receipts and kitchen tickets, manages the shift and receives courier cash. `/kitchen` turns any second screen into a kitchen display.

## Tasks
1. **Shell**: `data-theme="dark"`, `--tap: 64px`, landscape layout: left rail (`Buyurtmalar` with badge, `Yangi savdo`, `Stollar`, `Oshxona`, `Smena`) + content. Clock and connection indicator in the corner. Works at 1280×800 and 1920×1080.
2. **Device setup + PIN (P1)**: first run asks for the device token (stored in localStorage); then a big PIN pad `PIN kodni kiriting`; `Qulflash` returns to PIN without losing the current cart; auto-lock after 5 min idle (setting).
3. **Online board (P2)**: four columns, cards per spec, realtime from `staff` group + refetch on reconnect. New order: looping chime (Web Audio, user-gesture unlocked at login) + pulsing border until the card is opened. Accept with prep chips (default from settings), cancel with reason sheet. Courier name on cards. Takeaway `Mijozga berildi` → payment modal if unpaid.
4. **New sale (P3)**: category tabs + item tiles (big, 2-line names, price), search with on-screen keyboard (simple uz Latin layout incl. `o'` and `g'` keys), modifier sheet, order panel with `Zalda`/`Olib ketish`, table picker, line editing, discount (% or fixed; manager PIN prompt above the limit), totals, `Oshxonaga yuborish`, `To'lov`.
5. **Payment modal (P4)**: methods, split, `Numpad`, quick cash buttons, `Berilgan summa`, red negative `Qaytim`, `Chek chiqarish` toggle, `Tasdiqlash` with `Idempotency-Key`.
6. **Tables (P5)** grid with free/busy state, open bill total and elapsed time; tap opens the bill.
7. **Kitchen display (P6)** at `/kitchen` (kitchen PIN): orders in `cooking`, oldest first, big type, modifiers/comments highlighted, timers with amber/red + text (`5 daq kechikdi`), `Tayyor` button; newly sent dine-in lines appear on the same card marked `YANGI`. Optimised for a wall TV (readable from 2 m).
8. **Shift (P7)**: open with opening cash; X-report view; courier handover flow; close with counted cash → Z-report screen + print.
9. **Printing**: React print templates for receipt and kitchen ticket per SPEC (80 mm, `@page { size: 80mm auto; margin: 0 }`, monospace-friendly layout, bold large `#101` on tickets). Print via a hidden iframe + `window.print()`. Document in `docs/POS_SETUP.md` how to run Chrome with `--kiosk --kiosk-printing` on Windows (shortcut, autostart, default printer = thermal printer, paper size), so printing is silent. Respect `print_receipt` / `print_kitchen_ticket` settings; auto-print a kitchen ticket on accept and on `Oshxonaga yuborish`.
10. **Tests**: Vitest for totals/discount/change math and PIN lock behaviour; Playwright E2E (1280×800): PIN 1234 → open shift 200 000 → accept #101 with 25 daq → dine-in Stol 4 (Lag'mon Oddiy + Choy) → `Jami 47 300 so'm` → Plastik → receipt print called → Stol 4 `Bo'sh`; courier handover 93 000; X-report shows expected cash 293 000.

## Constraints
- No hover-only interactions; everything works by touch. No text smaller than 18 px except receipt templates.
- POS must stay responsive with 200 menu items and 30 open orders (virtualise if needed).
- Offline mode is phase 12 — structure data access through a small repository layer (`posApi`) so phase 12 can swap in local storage without rewriting screens.

## Acceptance criteria
- [ ] Golden step 2: new order #101 appears in `Yangi` within 3 s with sound and badge 1.
- [ ] Golden step 3: `25 daq` + `Qabul qilish` → card moves to `Tayyorlanmoqda`, kitchen ticket print triggered, `/kitchen` shows #101 within 3 s.
- [ ] Kitchen `Tayyor` → card moves to `Tayyor` on the board and courier app updates.
- [ ] Golden step 7 numbers: `Xizmat haqi 10% 4 300 so'm`, `Jami 47 300 so'm`; underpaying shows red negative `Qaytim`.
- [ ] Sale without open shift is blocked with `Avval smenani oching`.
- [ ] Discount 15 % asks for manager PIN; 9999 accepts.
- [ ] Receipt preview matches SPEC fields; kitchen ticket shows `ZALDA · Stol 4` and no prices.
- [ ] Tests, lint, typecheck pass; screenshots in `docs/screenshots/09-*.png`; `docs/POS_SETUP.md` written.

## Verify
```
pnpm --dir frontend --filter pos dev     # open http://localhost:5175 and /kitchen in a second window
pnpm --dir frontend --filter pos test && pnpm --dir frontend --filter pos e2e
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest the next phase.
