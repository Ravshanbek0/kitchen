# QOZON — Backend (Django + DRF)

Ko'p restoranli (multi-tenant) restoran boshqaruv tizimi backendi: har bir restoran
o'z xodimlari (admin/kassir/kuryer/afitsant), menyusi, omborxonasi va buyurtmalariga ega.
Platforma egasi (`frontend/platform`) yangi restoranlarni ro'yxatga oladi.

Mijoz (`customerApp`) buyurtma beradi → oshxona/kassa tayyorlaydi → kuryer (`delivery`)
yetkazadi → bu holat `admin` panelda jonli ko'rinadi (3 soniyada bir `polling`).

## Ishga tushirish

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows (PowerShell: .venv\Scripts\Activate.ps1)
pip install -r requirements.txt
cp .env.example .env          # kerak bo'lsa qiymatlarni o'zgartiring
python manage.py migrate
python manage.py seed_demo            # demo restoranlar + xodimlar + menyu
python manage.py seed_platform_owner  # platforma egasi hisobi
python manage.py runserver 8000
```

API manzili: `http://localhost:8000/api/`
Django admin (ichki, debug uchun): `http://localhost:8000/admin/`
API hujjatlari (Swagger UI): `http://localhost:8000/api/docs/`

## Autentifikatsiya

JWT (`djangorestframework-simplejwt`) orqali — rol asosida:

- `POST /api/auth/staff/login/` — restoran xodimi (admin/kassir/kuryer/afitsant)
- `POST /api/auth/platform/login/` — platforma egasi (Django superuser)
- `POST /api/auth/customer/request-otp/` + `verify-otp/` — mijoz, parolsiz (SMS kod)

Ommaviy (mijozga qaratilgan) endpointlar autentifikatsiyasiz ochiq; xodimga tegishli
har bir endpoint JWT va mos rol (`IsRestaurantAdmin`/`IsCourier`/`IsWaiter`/`IsStaff`)
talab qiladi, va har doim faqat o'z restoraningiz ma'lumotlariga scoped.

## Buyurtma holati oqimi

```
placed → preparing → ready → delivered (olib ketish/restoranda)
placed → preparing → ready → accepted (kuryer) → on_the_way → delivered (yetkazib berish)

har qanday holatdan → cancelled, delivered/cancelled dan tashqari
```

`preparing` holatiga o'tganda ombordagi xomashyo retsept (BOM) bo'yicha avtomatik
kamayadi (`apps/inventory/services.py`).

## Rasm yuklash

`POST /api/accounts/upload/` (multipart, maydon nomi `file`, faqat restoran admini) —
JPEG/PNG/WEBP, 5MB gacha. Javobda qaytgan `url`ni mahsulot/banner/restoran
`imageUrl`/`logoUrl` maydoniga yozing. Lokalda fayllar `backend/media/`ga tushadi
(`MEDIA_URL=/media/`, faqat `DEBUG=True` paytida Django serve qiladi — productionda
nginx/S3 kabi real fayl serveri kerak).

## SMS orqali OTP

Standart holatda (`.env`da `SMS_PROVIDER` bo'sh) — demo rejim: SMS yuborilmaydi, kod
javobda (`devCode`) qaytadi. Haqiqiy SMS uchun `.env`da:

```
SMS_PROVIDER=eskiz
ESKIZ_EMAIL=...
ESKIZ_PASSWORD=...
```

Boshqa provayder qo'shish uchun `apps/accounts/sms.py`ga yangi filial yetarli.
OTP so'rovlari bir telefon raqami uchun daqiqasiga 3 tagacha cheklangan (429).

## To'lov (Click/Payme)

Hozircha faqat naqd pul (`cash`) to'liq ishlaydi va customerApp checkout'i uni
to'g'ridan-to'g'ri, demo tarzda yakunlaydi. Click/Payme uchun haqiqiy merchant
hisobi va API kalitlari hali yo'q, shuning uchun ular ulanmagan — lekin ulash
nuqtasi `apps/payments/` ilovasida tayyor turibadi:

- `apps/payments/providers.py` — har provayder uchun `PaymentProvider` interfeysi.
  `CashProvider` to'liq ishlaydi; `ClickProvider`/`PaymeProvider` esa kalitlar
  bo'sh bo'lsa `PaymentNotConfiguredError` ko'taradi (hech qachon soxta "to'landi"
  simulyatsiya qilinmaydi).
- `POST /api/payments/initiate/` — `{"orderId": "QZ-5001", "provider": "cash|click|payme"}`.
  Naqd pul uchun darhol `Payment(status=paid)` yozuvi yaratadi; click/payme uchun
  kalitlar sozlanmagan bo'lsa `501` qaytaradi.
- `POST /api/payments/webhook/click/` va `/webhook/payme/` — provayderlardan
  kelishi kutilayotgan callback'lar uchun joy; hozircha `501`.
- Har bir `Payment` yozuvi (`apps/payments/models.py`) auditga yaroqli: qaysi
  provider, qachon, qanday holatda — shu jumladan muvaffaqiyatsiz urinishlar.

Haqiqiy merchant hisobi ochilganda: `.env`ga `CLICK_MERCHANT_ID`/`CLICK_SERVICE_ID`/
`CLICK_SECRET_KEY` (yoki `PAYME_MERCHANT_ID`/`PAYME_KEY`) qo'shiladi, so'ngra
`ClickProvider._call_initiate_api()` va `_verify_and_apply_webhook()` (shunga mos
`PaymeProvider` metodlari) yoziladi — `Order` modeliga yoki frontend'larga
hech qanday o'zgartirish kerak bo'lmaydi.

## Xodimlarning o'zi ro'yxatdan o'tishi (taklif havolasi / QR)

Admin har bir rol (afitsant, kuryer, omborchi) uchun doimiy taklif havolasi
oladi (`GET /api/accounts/invites/<role>/` — avtomatik yaratiladi, kerak bo'lsa
`.../rotate/` bilan eskisi bekor qilinib yangisi chiqariladi, `.../revoke/` bilan
butunlay o'chiriladi). Admin bu havolani (yoki undan yasalgan QR kodni, frontendda
`qrcode` paketi orqali) xodimga beradi — u linkni ochib (`/register/<token>`)
o'zi ism, login va parol kiritib ariza qoldiradi (`POST /api/public/invites/<token>/register/`,
autentifikatsiyasiz).

Shu tarzda yaratilgan profil `is_active=False, is_approved=False` holatda
qoladi — tizimga kira olmaydi (`StaffLoginView` buni rad etadi), admin panelning
tegishli sahifasida ("Afitsantlar"/"Kuryerlar"/"Omborchilar") "tasdiqlash
kutilayotganlar" ro'yxatida ko'rinadi. Admin "Tasdiqlash" bossa — `is_active`
va `is_approved` ikkalasi ham `True` bo'ladi va xodim kira oladi; "Rad etish"
bossa — akkaunt butunlay o'chiriladi. Admin to'g'ridan-to'g'ri yaratgan
xodimlar (eski usul) hamon ishlaydi va darhol tasdiqlangan hisoblanadi.

## Omborchi roli va xomashyo katalogi

`Profile.Role.WAREHOUSE_KEEPER` ("Omborchi") — ombor bilan shug'ullanadigan,
lekin retsept (BOM) sozlamalariga tegmaydigan alohida rol. U `Ingredient`,
`StockMovement` va `IngredientCatalog` endpointlariga kira oladi
(`IsRestaurantAdminOrWarehouseKeeper`), `RecipeItem` esa hamon faqat admin
uchun qoladi. Alohida `frontend/warehouse` ilovasi shu rol uchun yozilgan.

`IngredientCatalog` (`apps/inventory/models.py`) — restoranlarga bog'liq
bo'lmagan, umumiy ma'lumotnoma jadval: taom tayyorlashda tez-tez ishlatiladigan
~65 ta xomashyo/ichimlik nomi, birligi va toifasi bilan oldindan to'ldirilgan
(`0003_seed_ingredient_catalog` migratsiyasi). **Muhim**: bu yozuvlarning
shtrix kodlari atayin bo'sh qoldirilgan — hech qanday tasdiqlangan UPC/EAN
bazasi mavjud emas, shuning uchun soxta raqamlar o'ylab topilmagan. Katalog
"o'z-o'zidan o'sadi": omborchi haqiqiy shtrix kodi bilan yangi xomashyo
qo'shsa (`IngredientListCreateView.perform_create`), shu nom+shtrix kod
avtomatik katalogga qo'shiladi va keyingi safar tezda topiladi.

Frontendda ("Ombor" sahifasi — admin va omborchi ilovalarida) xomashyo qo'shish
oynasi ikki xil ishlaydi:
- **Nomi bo'yicha qidirish** — foydalanuvchi yoza boshlashi bilan
  `GET /api/inventory/catalog/?search=...` orqali moslikar ro'yxati chiqadi.
- **Shtrix kod skanerlash** — qidiruv maydoni jismoniy USB/Bluetooth shtrix
  kod skaner (qo'l skaneri) bilan ishlashga mo'ljallangan: bunday skanerlar
  klaviatura kabi ishlaydi — raqamlarni terib, oxirida Enter yuboradi.
  Shuning uchun kamera orqali JS bilan skanerlash (alohida npm paket, kamera
  ruxsati, beqaror ishlash) o'rniga oddiyroq va ombor sharoitida ishonchliroq
  yechim tanlandi: maydon Enter bosilganda, agar matn faqat raqamlardan iborat
  va kamida 6 ta belgidan iborat bo'lsa (`/^\d{6,}$/`), uni shtrix kod deb
  hisoblab `GET /api/inventory/catalog/?barcode=...` orqali qidiradi.

### Shtrix kod orqali kirim qabul qilish (narx va miqdorni tahrirlash)

`frontend/warehouse` ilovasidagi "Skanerlash" oynasi yuqoridagi katalog qidiruvidan
farqli — u **shu restorangda allaqachon mavjud xomashyoni** topadi va kirim
qabul qilish oynasini ochadi:

- Skanerlangan kod avval lokal (tarmoqsiz) ro'yxatdan — shu restoranning o'z
  xomashyolari orasidan — qidiriladi (`GET /api/inventory/ingredients/?barcode=...`
  bilan ham mumkin, restoran bo'yicha cheklangan). Topilsa — mahsulot nomi,
  joriy zaxirasi va joriy narxi (`costPerUnit`) ko'rsatilgan oyna ochiladi;
  omborchi narxni (agar yetkazib beruvchi o'zgartirgan bo'lsa) va qabul
  qilingan miqdorni qo'lda tahrirlab saqlaydi.
- Topilmasa — umumiy katalogdan (`?barcode=...`) nomi/birligi so'raladi va
  "Yangi xomashyo qo'shish" oynasi shtrix kod bilan oldindan to'ldirilib ochiladi
  — bu yerda ham nomi, narxi va boshqa barcha maydonlar qo'lda kiritiladi.

Saqlash `POST /api/inventory/ingredients/<id>/receive/` (`IngredientReceiveView`,
`apps/inventory/views.py`) orqali — bitta tranzaksiyada ham zaxirani oshiradi,
ham (agar narx berilgan bo'lsa) `cost_per_unit`ni yangilaydi, ham audit uchun
`StockMovement(reason=RESTOCK)` yozadi. Narx maydoni bo'sh qoldirilsa — eski
narx o'zgarmay qoladi.

## Testlar

```bash
pytest           # barcha testlar
pytest -v        # batafsil
```

Testlar `Order.advance()` holat mashinasini, ombordan avtomatik yechishni
(`consume_stock_for_order`), narx-firibgarlikdan himoyani (`recompute_items_and_subtotal`)
va ko'p-tenant izolyatsiyasini (bir restoran admin boshqa restoran ma'lumotini
ko'ra/o'zgartira olmasligini) qamrab oladi.

## API

To'liq va aniq ro'yxat uchun Swagger UI'ga qarang: `http://localhost:8000/api/docs/`.
Barcha maydon nomlari frontend bilan mos (`camelCase`): `orderType`, `customerName`,
`paymentMethod`, `deliveryFee`, `createdAt` va h.k.
