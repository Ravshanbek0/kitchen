# Qozon — Product Specification (v1)

Single source of truth for what we build. If code and this file disagree, this file wins until a decision in `docs/DECISIONS.md` changes it.
UI copy below is **Uzbek (Latin)** exactly as users must see it. Russian translations live in i18n files.

## Contents
1. Goal, users, roles
2. Apps and screens
   - 2.1 Customer app
   - 2.2 Courier app
   - 2.3 POS (kassa) + Kitchen display
   - 2.4 Admin panel
3. Business rules
4. Order state machine
5. Data model
6. API surface
7. Realtime
8. Offline (POS)
9. Non-functional requirements
10. Seed data
11. Golden scenario (system acceptance test)
12. Out of scope for v1

---

## 1. Goal, users, roles

A food ordering and delivery system for **one restaurant (oshxona)**, in the style of Yandex Eats, with four front-ends on one Django backend.

| Role | Uses | Can do |
|---|---|---|
| `customer` | Customer app | browse menu, order delivery/takeaway, track, cancel while `new`, reorder |
| `courier` | Courier app | go online/offline, claim orders, pick up, deliver, record payment, see own cash |
| `cashier` | POS | accept/cancel online orders, dine-in/takeaway sales, payments, receipts, shift, receive courier cash |
| `kitchen` | Kitchen display (`/kitchen` in POS) | see cooking orders, mark ready |
| `manager` | Admin panel + POS | everything cashier can + menu, stop-list, zones, staff, reports, cancel after cooking |
| `admin` | Admin panel | everything, incl. settings and roles |

All business tables carry `restaurant_id` (FK to `Restaurant`). v1 UI assumes exactly one restaurant; this keeps branches / multi-tenant possible later without a rewrite.

---

## 2. Apps and screens

General rules for all apps: every list has loading (skeleton), empty and error states; every destructive action asks for confirmation; every money value is formatted `93 000 so'm` (space thousands separator, no decimals).

### 2.1 Customer app (PWA, mobile-first, light theme)

Browsing does not require login. Login is requested at checkout.

**Bottom navigation (4):** `Menyu`, `Qidiruv`, `Buyurtmalar`, `Profil`.
**Cart:** not a tab. A floating pill above the nav appears when the cart is not empty: `Savat · 3 · 83 000 so'm`. Tapping opens the cart.

**C1. Menu (home)**
- Top: address pill `📍 Manzilni tanlang` → after choosing `Yetkazish: {short address}`. Tapping opens address picker (C7).
- Restaurant status chip: `Ochiq · 40–50 daq` (prep + zone travel range) or `Yopiq · 10:00 da ochiladi`.
- Search field (taps through to C3): `Taom qidirish…`
- Banner carousel (from admin), button `Ko'rish`.
- Category chips (horizontal, sticky on scroll): emoji/icon + name. Tapping scrolls to the section.
- Section `Mashhur taomlar` (items with `is_popular`), then one section per category.
- Item card: round plate photo, name, one-line description, price `45 000 so'm`, round `+` button. If the item has required modifiers, `+` opens C2; otherwise it adds 1 and turns into a stepper `− 1 +`.
- Unavailable item (stop-list): greyscale photo, label `Tugadi`, no `+`.

**C2. Item sheet (bottom sheet)**
- Large photo, name, description, base price.
- Modifier groups, e.g. `Hajmi (majburiy)` single-select radio; `Qo'shimchalar (ixtiyoriy)` multi-select with price deltas `+15 000 so'm`.
- Quantity stepper, comment field `Izoh (masalan: piyozsiz)`.
- Primary button shows the live line total: `Savatga qo'shish · 60 000 so'm`.
- Validation: required group not chosen → button disabled, group title turns red with `Tanlang`.

**C3. Search**
- Instant search by name (uz/ru), debounced 250 ms; results as item cards; empty state `Hech narsa topilmadi`.

**C4. Cart (`Savat`)**
- Rows: photo, name, chosen modifiers in muted text, stepper, line total; swipe or `×` removes. Header action `Tozalash` (confirm `Savatni tozalaysizmi?`).
- Summary: `Taomlar 83 000 so'm`, `Yetkazib berish 10 000 so'm` (or `Manzil tanlanmagan`), `Jami 93 000 so'm`.
- Min order hint (zone rule): `Minimal buyurtma 50 000 so'm. Yana 5 000 so'm qo'shing` and the button is disabled.
- Button `Rasmiylashtirish`.

**C5. Login sheet (only when needed)**
- `Telefon raqamingiz`, mask `+998 __ ___ __ __`, button `Kod olish`.
- `SMS kodni kiriting` (4 digits, auto-submit), resend `Qayta yuborish (0:59)`; wrong code `Kod noto'g'ri`; too many tries `Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring`.
- First login asks `Ismingiz` (optional, skippable).

**C6. Checkout (`Buyurtmani rasmiylashtirish`)**
- Segmented toggle `Yetkazib berish` | `Olib ketish`.
- Delivery block: `Manzil *` (text) + `Xaritadan belgilash`; `Podyezd`, `Qavat`, `Xonadon`; `Kuryerga izoh` (placeholder `Domofon kodi, mo'ljal va h.k.`).
- Takeaway block: restaurant address and `Tayyor bo'lganda xabar beramiz`.
- `Telefon raqam *` prefilled from profile.
- `To'lov usuli`: `Naqd pul`, `Karta (kuryerda terminal)`, `Click` (paid to courier via QR/transfer; online payment is phase 11).
- `Promokod` field + `Qo'llash`; success `Promokod qo'llandi: −8 300 so'm`; error `Promokod yaroqsiz`.
- Summary: `Taomlar`, `Chegirma` (if any), `Yetkazib berish`, `Jami`.
- Button `Buyurtma berish · 93 000 so'm`.
- Errors: outside all zones `Afsuski, bu manzilga yetkazib bera olmaymiz`; closed `Oshxona hozir yopiq. Buyurtmalar 10:00 dan qabul qilinadi`; item became unavailable `{name} tugab qoldi. Savatdan olib tashlandi` (cart updated, user stays on checkout).
- On success: navigate to C8, toast `Buyurtmangiz qabul qilindi`, cart cleared.

**C7. Address picker**
- Full-screen map with a fixed centre pin; address text under the pin updates after map stops (reverse geocode). Button `Shu manzil`.
- Out-of-zone: pin turns grey, text `Bu hududga yetkazib bermaymiz`, button disabled. Delivery zones drawn as soft tinted polygons.
- Saved addresses list (`Manzillarim`) above the map when logged in.

**C8. Order tracking (`Buyurtma #101`)**
- Signature element: **status ring** around the big order number that fills in steps.
- Status text per state:
  - `new` → `Oshxona tasdiqlashini kutyapmiz`
  - `cooking` → `Tayyorlanmoqda`
  - `ready` → `Tayyor, kuryerni kutyapti` (takeaway: `Tayyor! Olib ketishingiz mumkin`)
  - `on_the_way` → `Kuryer yo'lda`
  - `delivered` → `Yetkazildi. Yoqimli ishtaha!` / takeaway `completed` → `Berildi. Yoqimli ishtaha!`
  - `cancelled` → `Bekor qilindi: {reason}`
- ETA line: `Taxminan 19:45 da`.
- When a courier is assigned: card with courier name and `Qo'ng'iroq qilish` (tel: link). During `on_the_way`: small map with courier dot (updates live).
- Items and totals collapsed under `Buyurtma tarkibi`.
- `Buyurtmani bekor qilish` visible only while `new` (confirm dialog).

**C9. Orders (`Buyurtmalarim`)**
- Active orders on top with status pill; history below. Each row: `#101 · 6-dekabr, 19:05 · 93 000 so'm`. Button `Qayta buyurtma` (re-adds available items, reports unavailable ones).

**C10. Profile (`Profil`)**
- `Ism`, phone (read-only), `Manzillarim` (edit/delete), `Til: O'zbekcha / Русский`, `Chiqish`.

### 2.2 Courier app (PWA, mobile, light high-contrast theme for outdoor use)

**K1. Login:** `Login`, `Parol`, `Kirish`. Stays logged in (refresh token).

**K2. Header:** big availability toggle `Ishdaman` (online, green) / `Dam olyapman` (offline, grey). Offline couriers do not see available orders and get no notifications.

**Tabs (3):** `Bo'sh` (badge = count), `Mening`, `Hisobim`.

**K3. Available orders (`Bo'sh`)** — orders with status `cooking` or `ready`, type `delivery`, no courier yet, newest first.
- Card: `#101`, state chip `Tayyorlanmoqda · 12 daq qoldi` or `Tayyor`; destination short address + straight-line distance `3,2 km`; `93 000 so'm · Naqd`; `3 ta taom`; button `Olaman`.
- Race lost: toast `Bu buyurtmani boshqa kuryer oldi`, card disappears.
- Limit reached (`max_active_orders_per_courier`): button disabled with hint `Avval joriy buyurtmalarni yetkazing`.

**K4. My orders (`Mening`) → order screen**
- Stepper: `Oshxonada` → `Yo'lda` → `Yetkazildi`.
- Customer: name, `Qo'ng'iroq qilish`, address, `Podyezd / Qavat / Xonadon`, comment, `Xaritada ochish` (deep link to Yandex Maps / Navigator with lat,lng).
- Items list with modifiers; totals; payment method.
- Primary button by state: `Oshxonadan oldim` (enabled only when `ready`; while `cooking` shows `Tayyorlanmoqda…`) → `Mijozga yetkazdim`.
- `Mijozga yetkazdim` opens K5 (unless already paid online).

**K5. Payment sheet (`To'lovni qabul qilish`)**
- `Jami: 93 000 so'm`. Method chips `Naqd`, `Karta`, `Click`; split allowed (several amounts, auto-sum must equal total).
- For cash: `Mijoz bergan summa` → `Qaytim: 7 000 so'm` (red and negative while underpaid; confirm disabled).
- Button `Tasdiqlash`. Result: payment(s) saved, order → `delivered`, cash part added to courier's cash balance.

**K6. My account (`Hisobim`)**
- Big number `Qo'limdagi naqd: 93 000 so'm` with hint `Smena oxirida kassaga topshiring`.
- `Bugun: 1 ta yetkazish`; list of today's deliveries; history of cash handovers.

**Location:** while the courier has an order `on_the_way` and the app is open, send position every 15 s. (PWA limitation: no background tracking with screen locked — acceptable for v1, see §12.)

### 2.3 POS / kassa (PWA in Chrome kiosk mode, touch-first, dark theme, landscape ≥ 1280×800)

**P1. Device + PIN login:** device is registered once by a manager (gets a device token). Staff log in with `PIN kodni kiriting` (4–6 digits). Lock button `Qulflash` returns to PIN screen without losing state.

**Left rail:** `Buyurtmalar` (badge = new online orders), `Yangi savdo`, `Stollar`, `Oshxona`, `Smena`.

**P2. Online orders board (`Buyurtmalar`)** — columns `Yangi` | `Tayyorlanmoqda` | `Tayyor` | `Yo'lda`.
- New card arrives with a sound and a pulsing border until opened.
- Card: `#101`, time `19:05`, type icon (delivery / takeaway), items with modifiers, comment, total, payment method, customer phone.
- On `Yangi`: prep chips `15 daq`, `25 daq`, `40 daq` (default = setting) + `Qabul qilish`; `Bekor qilish` → reason sheet: `Taom tugagan`, `Oshxona band`, `Mijoz bilan bog'lanib bo'lmadi`, `Boshqa` (+ text).
- Accept → status `cooking`, kitchen ticket prints (if enabled), customer notified.
- On `Tayyor` for takeaway: button `Mijozga berildi` (completes after payment modal if unpaid).
- Courier name shown on card once assigned.

**P3. New sale (`Yangi savdo`)**
- Left: category tabs + large item tiles (name, price, optional photo); search `Qidirish`. Unavailable tiles disabled with `Tugadi`.
- Right: order panel. Toggle `Zalda` | `Olib ketish`; for `Zalda` choose table `Stol 4`.
- Lines: name, modifiers, qty `−`/`+`, line total; tap line → edit modifiers / comment / remove.
- Totals: `Taomlar 43 000 so'm`, `Xizmat haqi 10% 4 300 so'm` (dine-in only), `Chegirma` (% or fixed, manager PIN if > setting), `Jami 47 300 so'm`.
- Buttons: `Oshxonaga yuborish` (dine-in: sends new lines to kitchen, bill stays open on the table), `To'lov`.

**P4. Payment modal (`To'lov`)**
- `Jami: 47 300 so'm`; method buttons `Naqd`, `Plastik`, `Click`; split rows; on-screen numpad with `00`, `C`, `←`; quick cash buttons (`50 000`, `100 000`, `Aniq summa`).
- `Berilgan summa`, `Qaytim` (red when negative).
- Toggle `Chek chiqarish` (on by default). Button `Tasdiqlash` → order `completed`, receipt printed, table freed.

**P5. Tables (`Stollar`)** — grid of tables: `Bo'sh` (outlined) / `Band · 43 000 so'm · 25 daq` (filled). Tap opens the bill in P3.

**P6. Kitchen display (`Oshxona`, route `/kitchen`, can run on a separate screen)**
- Shows orders in `cooking` (all types), oldest first, as large cards: `#101`, type label `YETKAZISH` / `OLIB KETISH` / `ZALDA · Stol 4`, items with qty in very large text, modifiers and comments highlighted.
- Timer since acceptance; card border turns amber at 80 % of prep time and red when late.
- Tap `Tayyor` → status `ready`; couriers and customer notified.

**P7. Shift (`Smena`)**
- `Smenani ochish` with `Kassadagi boshlang'ich naqd`. Sales are blocked without an open shift (`Avval smenani oching`).
- `X-hisobot` (current totals by method and type) and `Smenani yopish` (count cash → expected vs counted, difference) → `Z-hisobot`.
- `Kuryerdan naqd qabul qilish`: pick courier → `Qo'lidagi naqd: 93 000 so'm` → amount → `Qabul qildim`. Courier balance decreases, shift cash increases.

**Printing (v1):** browser printing with print CSS for 80 mm paper; POS runs in Chrome `--kiosk --kiosk-printing` so printing is silent. Two templates:
- Receipt: restaurant name, address, phone, `Chek #`, date/time, cashier, lines (qty × price, modifiers), subtotal, service fee, discount, total, payment split, change, `Xaridingiz uchun rahmat!`.
- Kitchen ticket: huge `#101`, type label, table, time, items with modifiers and comments; no prices.

### 2.4 Admin panel (web, desktop, light theme)

Navigation: `Bosh sahifa`, `Buyurtmalar`, `Menyu`, `Stop-list`, `Yetkazish zonalari`, `Xodimlar`, `Mijozlar`, `Aksiyalar`, `Hisobotlar`, `Sozlamalar`.

- **Bosh sahifa:** today's revenue, orders count, average check, average delivery time (created → delivered), live orders by status, top 5 dishes, couriers online.
- **Buyurtmalar:** filterable table (date, status, type, courier, payment), order detail drawer with status log; manager can cancel (with reason) or reassign courier.
- **Menyu:** categories (sort by drag), items (photo upload with crop to square, uz/ru names and descriptions, price, popular flag, prep minutes), modifier groups (min/max select) and modifiers.
- **Stop-list:** one screen with all items and modifiers as toggles; change propagates to all apps within 5 s.
- **Yetkazish zonalari:** map editor to draw polygons; per zone `Yetkazish narxi`, `Minimal buyurtma`, `Yo'l vaqti (daq)`, active toggle, colour.
- **Xodimlar:** create/disable staff, set role, reset password/PIN; POS devices (register / revoke).
- **Mijozlar:** list with orders count and total spent; customer detail with orders.
- **Aksiyalar:** banners (image, title, link to item/category, period, order) and promo codes (percent or fixed, min order, period, total limit, per-customer limit).
- **Hisobotlar:** date range; sales by day, by payment method, by order type, by cashier; top dishes; courier performance (deliveries, average delivery time); cancellations by reason; export CSV and XLSX.
- **Sozlamalar:** restaurant name, phone, address + map point, working hours per weekday, manual `Hozir yopiq` override, default prep minutes, dine-in service fee %, max active orders per courier, max discount without manager PIN, receipt header/footer, printing on/off.

---

## 3. Business rules

1. **Money:** UZS only, stored as integer so'm (`BigIntegerField`). No floats anywhere. Percent results round half-up to the nearest 100 so'm (e.g. 10 % of 43 000 = 4 300; 10 % of 83 000 = 8 300).
2. **Price snapshot:** every `OrderItem` stores name, unit price and chosen modifiers (name + delta) at order time. Later menu changes never alter past orders.
3. **Line total** = (base price + sum of modifier deltas) × qty.
4. **Order total** = subtotal − discount + delivery fee + service fee. Promo discount applies to subtotal only, never to delivery fee.
5. **Zones:** a delivery address must be inside an active zone polygon (point-in-polygon on the server). If zones overlap, the zone with the lowest delivery fee wins. Zone gives `delivery_fee`, `min_order` (compared with subtotal before discount), `travel_minutes`.
6. **Working hours:** online orders are rejected when the restaurant is closed (schedule or manual override). POS sales are allowed whenever a shift is open.
7. **Stop-list:** unavailable items/modifiers cannot be ordered (API 409 `item_unavailable` with the list of offending items). No ingredient stock in v1.
8. **ETA:** before acceptance show range `default_prep + travel` to `+10` minutes. On acceptance, `promised_at = accepted_at + prep_minutes + travel_minutes` (takeaway: no travel).
9. **Courier claim:** only `online` couriers, only orders of type `delivery` in `cooking`/`ready` with no courier, and only while the courier has fewer active orders than `max_active_orders_per_courier`. Claim is atomic (`SELECT … FOR UPDATE`); the loser gets 409.
10. **Payment:** unpaid delivery orders are paid at `Mijozga yetkazdim`; split payments must sum exactly to the total; cash `received_amount ≥ cash part`, change = difference. Cash collected by a courier is added to the **courier cash ledger**; handover to the cashier is a ledger entry that moves it into the shift. Balances are always computed from ledger rows, never edited.
11. **Shift:** every POS payment and courier handover belongs to the open shift of that device. One open shift per device.
12. **Order numbers:** human number `#N` sequential per restaurant per business day, starting at 101 each day (business day changes at 05:00 local, so late-night orders stay in the previous day). Internal IDs are UUIDv7.
13. **Cancellation:** customer may cancel only in `new`. Cashier may cancel `new`. After `cooking`, only manager/admin, reason required. Cancelling a paid order requires a refund record (manual in v1) — shown as a warning.
14. **Idempotency:** order creation, courier claim, status transitions, payments and sync push accept an `Idempotency-Key` header; a replay returns the first result and changes nothing.
15. **Phones:** stored as `+998XXXXXXXXX`; validated.
16. **Audit:** every status change writes `OrderStatusLog` (from, to, by, at, note).

---

## 4. Order state machine

```mermaid
stateDiagram-v2
    [*] --> new: customer places (app)
    [*] --> cooking: cashier creates (POS, dine-in/takeaway)
    new --> cooking: cashier accepts (prep minutes)
    new --> cancelled: customer / cashier (reason)
    cooking --> ready: kitchen or cashier
    cooking --> cancelled: manager (reason)
    ready --> on_the_way: assigned courier "Oshxonadan oldim" (delivery)
    ready --> completed: cashier "Mijozga berildi" (takeaway) / bill paid (dine-in)
    on_the_way --> delivered: courier after payment
    delivered --> [*]
    completed --> [*]
    cancelled --> [*]
```

| From | To | Who | Side effects |
|---|---|---|---|
| — | `new` | customer | price snapshot, number, zone/fee, ETA range; WS `order.created` to staff; Telegram to admin chat |
| `new` | `cooking` | cashier, manager | `accepted_at`, `prep_minutes`, `promised_at`; kitchen ticket; WS to staff, couriers, customer; push to online couriers |
| `new` | `cancelled` | customer, cashier, manager | reason; WS; push to customer |
| `cooking` | `ready` | kitchen, cashier, manager | `ready_at`; WS; push to assigned courier / customer (takeaway) |
| `cooking` | `cancelled` | manager, admin | reason required; WS; push |
| `ready` | `on_the_way` | assigned courier | `picked_up_at`; WS; push to customer |
| `on_the_way` | `delivered` | assigned courier | requires payment(s) = total unless prepaid; courier cash ledger entry; `delivered_at` |
| `ready` | `completed` | cashier | requires full payment; receipt |
| dine-in open bill | `completed` | cashier | payment; receipt; table freed |

Courier assignment is a field (`courier_id`, `assigned_at`), not a state: it can happen in `cooking` or `ready`. Manager may reassign before `on_the_way`.
Any transition not in the table returns 409 `invalid_transition`.

---

## 5. Data model

All models: `id` UUIDv7 primary key, `created_at`, `updated_at`; business models have `restaurant` FK.

- **accounts:** `User` (phone unique nullable for staff, username, name, role, language, is_active); `CourierProfile` (user, is_online, vehicle `piyoda|velo|moto|avto`, last_lat, last_lng, last_seen_at); `OtpCode` (phone, code_hash, expires_at, attempts, consumed_at); `Device` (name, token_hash, last_seen_at, is_active).
- **restaurant:** `Restaurant` (name, phone, address, lat, lng, timezone `Asia/Tashkent`, is_closed_override); `WorkingHours` (weekday, opens, closes); `Settings` (default_prep_minutes, service_fee_percent, max_active_orders_per_courier, max_discount_percent_without_pin, receipt_header, receipt_footer, print_kitchen_ticket, print_receipt).
- **menu:** `Category` (name_uz, name_ru, emoji, sort, is_active); `MenuItem` (category, name_uz/ru, description_uz/ru, price, photo, is_available, is_popular, prep_minutes, sort); `ModifierGroup` (name_uz/ru, min_select, max_select, sort; M2M to items); `Modifier` (group, name_uz/ru, price_delta, is_available, sort).
- **delivery:** `DeliveryZone` (name, polygon GeoJSON in JSONB, delivery_fee, min_order, travel_minutes, color, is_active); `CustomerAddress` (user, label, text, lat, lng, entrance, floor, apartment, comment).
- **promo:** `Banner` (image, title_uz/ru, target_type `item|category|none`, target_id, starts_at, ends_at, sort, is_active); `PromoCode` (code unique per restaurant, kind `percent|fixed`, value, min_subtotal, starts_at, ends_at, max_uses, max_uses_per_customer, is_active); `PromoRedemption` (promo, order, customer).
- **orders:** `Order` (number, business_date, type `delivery|takeaway|dine_in`, source `app|pos`, status, customer, phone, address fields snapshot + lat/lng, zone, table, subtotal, discount, delivery_fee, service_fee, total, payment_method_expected `cash|card|click|online`, payment_status `unpaid|paid`, prep_minutes, promised_at, courier, assigned_at, accepted_at, ready_at, picked_up_at, delivered_at, completed_at, cancelled_at, cancel_reason, comment, local_number, device, idempotency_key unique nullable); unique (`restaurant`, `business_date`, `number`); `OrderItem` (order, menu_item, name_snapshot, unit_price, qty > 0, modifiers JSONB snapshot `[{id,name,price_delta}]`, line_total, comment, sent_to_kitchen_at); `OrderStatusLog`.
- **pos:** `Table` (name, seats, sort, is_active); `CashShift` (device, opened_by, opened_at, opening_cash, closed_by, closed_at, counted_cash, expected_cash, difference).
- **payments:** `Payment` (order, method `cash|card|click|online`, amount, received_amount, change, taken_by, shift nullable, courier nullable, idempotency_key); `CourierCashEntry` (courier, kind `collected|handover`, amount signed, order nullable, shift nullable, created_by).
- **notifications:** `PushSubscription` (user, endpoint, p256dh, auth); `TelegramLink` (user, chat_id); `TelegramLinkCode` (code, user, expires_at).
- **sync:** `IdempotencyRecord` (key, user/device, endpoint, response_status, response_body, created_at).

---

## 6. API surface (REST, `/api/v1/`, OpenAPI at `/api/schema/`, docs at `/api/docs/`)

- **auth:** `POST auth/otp/request`, `POST auth/otp/verify`, `POST auth/staff/login`, `POST auth/pos/pin-login`, `POST auth/refresh`, `POST auth/ws-ticket`, `GET/PATCH me`.
- **public catalog:** `GET restaurant` (status, hours, ETA range), `GET menu` (categories + items + modifiers, ETag), `GET banners`, `POST delivery/quote` ({lat,lng,subtotal} → zone, fee, min_order, eta or 422 `out_of_zone`), `POST promo/validate`.
- **customer:** `GET/POST/PATCH/DELETE addresses`, `POST orders`, `GET orders`, `GET orders/{id}`, `POST orders/{id}/cancel`, `POST orders/{id}/reorder`, `POST push/subscribe`.
- **courier:** `POST courier/status` (online/offline), `GET courier/orders/available`, `GET courier/orders/mine`, `POST courier/orders/{id}/claim`, `POST courier/orders/{id}/pickup`, `POST courier/orders/{id}/deliver` (with payments), `POST courier/location`, `GET courier/cash`.
- **pos:** `GET pos/orders?status=`, `POST pos/orders` (dine-in/takeaway), `PATCH pos/orders/{id}` (lines while open), `POST pos/orders/{id}/send-to-kitchen`, `POST pos/orders/{id}/accept`, `POST pos/orders/{id}/cancel`, `POST pos/orders/{id}/ready`, `POST pos/orders/{id}/pay`, `POST pos/orders/{id}/complete`, `GET pos/tables`, `POST pos/shifts/open`, `POST pos/shifts/{id}/close`, `GET pos/shifts/current/x-report`, `POST pos/courier-handover`, `POST sync/push`, `GET sync/menu?since=`.
- **admin:** CRUD for categories, items, modifier groups, modifiers, zones, banners, promo codes, tables, staff, devices, settings, working hours; `PATCH menu/availability` (bulk stop-list); `GET admin/orders`, `POST admin/orders/{id}/reassign`, `GET reports/*` (+ `?format=csv|xlsx`), `GET dashboard`.

Errors: JSON `{ "code": "item_unavailable", "message": "<uz text>", "details": {...} }`. Codes used by clients: `out_of_zone`, `below_min_order`, `restaurant_closed`, `item_unavailable`, `invalid_transition`, `already_claimed`, `courier_limit`, `payment_mismatch`, `shift_closed`, `otp_invalid`, `otp_rate_limited`.

---

## 7. Realtime (Django Channels, WebSocket `/ws/`)

- Client gets a 60-second one-time ticket from `POST auth/ws-ticket`, connects with `?ticket=`. No JWT in URLs.
- Groups: `staff` (cashier, kitchen, manager, admin), `couriers_online`, `courier_{id}`, `order_{id}` (owner customer + staff), `menu` (anyone).
- Events (JSON `{type, data}`): `order.created`, `order.updated` (status, courier, eta), `order.claimed` (to couriers, removes card), `menu.updated` (availability changes), `courier.location` (to `order_{id}`).
- Clients must also refetch on reconnect (events can be missed).

---

## 8. Offline (POS only, phase 12)

- App shell, menu snapshot, tables and settings cached (service worker + IndexedDB).
- Dine-in and takeaway sales, kitchen tickets and payments work offline; records get client UUIDv7 IDs and a local number `K1-17` (device code + local sequence). Server keeps `local_number` and assigns `#N` on sync.
- Outbox table: `{id, kind, payload, idempotency_key, created_at, attempts, last_error}`; `POST sync/push` applies each item in its own transaction, idempotent.
- UI: banner `Internet yo'q — onlayn buyurtmalar ko'rinmaydi, zal savdosi ishlayapti`; counter `Yuborilmagan savdolar: 3`; button `Hozir yuborish`; auto-sync when back online.
- Online orders board, courier handover and shift close require network (buttons disabled with hint).

---

## 9. Non-functional requirements

- New online order visible on POS ≤ 3 s; stop-list change visible in customer app ≤ 5 s.
- `GET menu` p95 ≤ 200 ms (ETag, cached); order create p95 ≤ 500 ms.
- Customer app: works from 360 px width; Lighthouse mobile performance ≥ 85, accessibility ≥ 95; installable PWA.
- Browsers: Android Chrome, iOS Safari 16.4+ (web push needs installed PWA), desktop Chrome for POS/admin.
- Security: OTP rate limits (per phone and per IP), JWT access 15 min / refresh 30 days (staff 7 days), permissions tested per role, secrets only in env, CORS whitelist, HTTPS only in production.
- Logging: structured JSON logs, Sentry for backend and frontends; daily PostgreSQL backups with 14-day retention and a tested restore.
- i18n: `uz` (default) and `ru` for customer app; staff apps `uz` with `ru` optional.

---

## 10. Seed data (`python manage.py seed_demo`)

Restaurant **Qozon** (placeholder name), Tashkent, hours 10:00–23:00 daily, default prep 25 min, service fee 10 %, max 2 active orders per courier.

| Category | Items (price, so'm) |
|---|---|
| 🍚 Milliy taomlar | Osh 45 000 (group `Qo'shimchalar`, optional, max 2: Qazi +15 000, Bedana tuxum +5 000); Lag'mon 38 000 (group `Hajmi`, required, 1: Oddiy +0, Katta +10 000); Manti (4 dona) 32 000; Shashlik (1 six) 22 000 |
| 🥟 Somsa va non | Somsa 12 000; Tandir non 5 000 |
| 🥗 Salatlar | Achchiq-chuchuk 15 000 |
| 🥤 Ichimliklar | Coca-Cola 1L 14 000; Choy (choynak) 5 000 |
| 🍯 Shirinliklar | Chak-chak 18 000 |

- Popular: Osh, Somsa, Lag'mon, Shashlik.
- Zones (placeholder polygons around central Tashkent): `Markaz` fee 10 000, min 50 000, travel 15 min; `Chekka` fee 18 000, min 80 000, travel 30 min.
- Promo code `QOZON10`: 10 %, min subtotal 60 000.
- Users (dev only): customer Nodirbek `+998901234567`; couriers `jasur` / `jasur123`, `bekzod` / `bekzod123`; cashier Dilnoza PIN `1234`; kitchen PIN `5678`; manager `manager` / `manager123` (PIN `9999`); admin `admin` / `admin123`. POS device `Kassa-1` (code `K1`).
- Tables `Stol 1` … `Stol 10`.

---

## 11. Golden scenario (system acceptance test — phase 13 automates it)

1. Customer Nodirbek picks an address inside `Markaz`, adds **Osh** (45 000), **Somsa × 2** (24 000), **Coca-Cola 1L** (14 000). Cart pill: `Savat · 3 · 83 000 so'm`. Delivery 10 000, **Jami 93 000 so'm**. Payment `Naqd pul`. Places order → order **#101**, status `new`, toast `Buyurtmangiz qabul qilindi`, tracking shows `Oshxona tasdiqlashini kutyapmiz`.
2. Within 3 s POS `Buyurtmalar` badge = 1, card #101 in `Yangi` with sound; Telegram admin chat gets the order.
3. Cashier picks `25 daq`, taps `Qabul qilish` → `cooking`; kitchen ticket prints; `/kitchen` shows #101; customer sees `Tayyorlanmoqda` and `Taxminan HH:MM da` (accepted_at + 25 + 15 min).
4. Couriers Jasur and Bekzod (both online) see #101 in `Bo'sh`. Both tap `Olaman` at the same moment → exactly one gets it (Jasur); Bekzod sees `Bu buyurtmani boshqa kuryer oldi`.
5. Kitchen taps `Tayyor` → `ready`. Jasur taps `Oshxonadan oldim` → `on_the_way`; customer sees `Kuryer yo'lda` and the courier on the map.
6. Jasur taps `Mijozga yetkazdim`, chooses `Naqd`, enters 100 000 → `Qaytim: 7 000 so'm`, `Tasdiqlash` → `delivered`. Payment 93 000 cash linked to #101; Jasur's `Qo'limdagi naqd: 93 000 so'm`.
7. At the counter: table `Stol 4`, **Lag'mon (Oddiy)** 38 000 + **Choy** 5 000 = 43 000; service 10 % = 4 300; **Jami 47 300 so'm**; `Oshxonaga yuborish`; later `To'lov` → `Plastik` 47 300 → receipt printed → order #102 `completed`, Stol 4 `Bo'sh`.
8. Cashier: `Kuryerdan naqd qabul qilish` → Jasur → 93 000 → Jasur's cash = 0; X-report cash includes 93 000.
9. Manager puts **Manti** on stop-list → within 5 s the customer app shows `Tugadi` on Manti; an API order containing Manti → 409 `item_unavailable`.
10. Report for today: 2 completed orders (1 delivery, 1 dine-in), revenue **140 300 so'm**, cash 93 000, card 47 300, average check 70 150.

Offline extension (phase 12): with network off, sell **Somsa × 3** takeaway = 36 000 cash on POS (local number `K1-1`), counter `Yuborilmagan savdolar: 1`; network on → counter 0, server has the order with a `#N` number, revenue 176 300, cash 129 000. Re-sending the same batch changes nothing.

---

## 12. Out of scope for v1 (do not build unless a phase says so)

- Multiple branches / multi-tenant UI (data model is ready via `restaurant_id`).
- Ingredient stock, recipes, purchasing.
- Courier payroll, background GPS tracking with locked screen (needs a native wrapper later, e.g. Capacitor).
- Loyalty / cashback, ratings and reviews, scheduled (future-time) orders.
- Real fiscal receipts (only an interface + stub in phase 11; legal requirements must be confirmed before launch).
- Online card payment is optional (phase 11), behind an interface.
