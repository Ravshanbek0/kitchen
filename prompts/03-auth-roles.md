# Phase 03 — Authentication, roles, permissions

You are a senior Django security-minded engineer working in this repo.
Read `CLAUDE.md`, `docs/SPEC.md` §1, §2.1 (C5), §2.3 (P1), §6 (auth), §7 (ws ticket), §9 (security) and `docs/PROGRESS.md` first.
Start in plan mode and wait for my OK.

## Goal
Each kind of user can sign in the way the spec says, gets JWTs, and can only reach what their role allows. WebSockets authenticate with one-time tickets.

## Tasks
1. **SMS provider interface** `notifications/sms.py`: `SmsProvider.send(phone, text)`; `ConsoleSmsProvider` (logs the code, used in dev/test); real provider comes in phase 11. Selected by setting `SMS_PROVIDER`.
2. **Customer OTP**
   - `POST auth/otp/request {phone}` → validates `+998XXXXXXXXX`, creates a 4-digit code (hashed, expires in 3 min), sends `Qozon: tasdiqlash kodi 1234`. Rate limits: 1 per 60 s per phone, 5 per hour per phone, 20 per hour per IP → 429 `otp_rate_limited`.
   - `POST auth/otp/verify {phone, code}` → max 5 attempts per code; success creates the user (role `customer`) if new and returns `{access, refresh, user, is_new}`; wrong code → 400 `otp_invalid` with message `Kod noto'g'ri`.
   - In `DEBUG` with `OTP_DEV_CODE` set, that code always works (never in prod — guarded by a startup check).
3. **Staff login** `POST auth/staff/login {username, password}` for courier, manager, admin. Lockout after 10 failures in 15 min.
4. **POS device + PIN**
   - Manager registers a device in admin/API → one-time device token shown once (stored hashed).
   - `POST auth/pos/pin-login` with header `X-Device-Token` and `{pin}` → JWT for cashier/kitchen/manager whose PIN matches, scoped to that device (`device_id` claim). Wrong device token → 401; wrong PIN 5 times → device locked for 5 min.
5. JWT: access 15 min, refresh 30 days (customers) / 7 days (staff), rotation + blacklist on logout. `GET/PATCH me` (name, language).
6. **Permissions**: DRF permission classes per role (`IsCustomer`, `IsCourier`, `IsCashier`, `IsKitchen`, `IsManager`, `IsAdmin`, combinable) and object-level checks (customer only own orders/addresses; courier only own assigned orders). A matrix in `docs/ARCHITECTURE.md` (endpoint group × role).
7. **WebSocket auth**: `POST auth/ws-ticket` → random ticket in Redis, TTL 60 s, single use; Channels middleware validates `?ticket=` and attaches the user; joins groups by role per SPEC §7. Reject with close code 4401 if invalid.
8. Throttling settings for anonymous and authenticated users.

## Constraints
- Never log OTP codes, PINs or tokens outside the console SMS provider in dev.
- Phone normalisation in one helper used everywhere.

## Acceptance criteria
- [ ] OTP flow for `+998901234567`: request → console shows code → verify → 200 with tokens and `is_new: true` first time, `false` after.
- [ ] Second OTP request within 60 s → 429 `otp_rate_limited`; 6th wrong attempt → code invalidated.
- [ ] `jasur / jasur123` logs in as courier; `Kassa-1` + PIN `1234` logs in as cashier; PIN `1234` with a revoked device → 401.
- [ ] Permission tests: customer → `pos/*` 403; courier → `admin/*` 403; cashier → `courier/*` 403; kitchen can only reach `pos/orders` read + `ready`; customer A cannot read customer B's order (404).
- [ ] WS: connecting without a ticket closes with 4401; a used ticket cannot be reused; a cashier socket is in group `staff`.
- [ ] All tests and lint pass.

## Verify
```
make test
http POST :8000/api/v1/auth/otp/request phone=+998901234567
# read the code from the API logs, then
http POST :8000/api/v1/auth/otp/verify phone=+998901234567 code=XXXX
```

## When done
Append to `docs/PROGRESS.md`, summarise, suggest phase 04.
