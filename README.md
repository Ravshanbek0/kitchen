# Qozon — oshxona uchun yetkazib berish tizimi: reja va Claude Code promptlari

Bu paket bitta oshxona uchun Yandex Eats'ga o'xshash tizimni noldan qurishning to'liq rejasini o'z ichiga oladi. Tizim 4 ta ilova va bitta umumiy backenddan iborat. Barcha qadamlar Claude Code'ga bosqichma-bosqich beriladigan promptlar shaklida yozilgan.

> "Qozon" vaqtinchalik nom. Uni o'zgartirish uchun `CLAUDE.md`, `docs/SPEC.md` va `docs/DESIGN.md` fayllarida "Qozon" so'zini almashtiring.

## 0. Portfolio yo'nalishi (hozir shuni qiling)

Loyiha hozircha portfolio uchun bo'lgani sababli to'liq production rejasidan ko'ra qisqaroq yo'l ishlatiladi:

| Bosqich | Holati |
|---|---|
| 00–10 | Qilinadi. Bu tizimning o'zi, portfolioda shular ko'rinadi |
| **14 — Portfolio demo** | **Qilinadi.** Demo rejim, avtopilot, loyiha sahifasi, video va GIF'lar, arzon deploy |
| 11 | Ixtiyoriy, faqat Telegram bot qismi. aiogram'ni ko'rsatish uchun yaxshi, 1–2 kun oladi |
| 12, 13 | O'tkazib yuboriladi. Bular haqiqiy mijoz paydo bo'lganda kerak bo'ladi |

**Ishlash tartibi:** 00 → 01 → … → 10 → 14 (agar xohlasangiz, keyin 11).
**Vaqt:** taxminan **5–7 hafta**.

14-bosqichda nimalar qilinadi:
- **Bir bosish bilan kirish.** Har bir ilovaning kirish ekranida `Demo mijoz sifatida kirish`, `Kassir (PIN 1234)` kabi tugmalar bo'ladi. SMS kodi demo'da har doim `1111`.
- **Avtopilot.** Saytni ochgan odam yolg'iz bo'lsa ham buyurtma to'liq yo'lni bosib o'tadi: tizim o'zi qabul qiladi, taom tayyorlanadi, kuryer xaritada harakatlanadi, buyurtma yetkaziladi. Portfolioda eng kuchli taassurotni shu qoldiradi.
- **Loyiha sahifasi** (inglizcha va o'zbekcha): qaysi muammo hal qilingani, 4 ta ilovaga havolalar, skrinshotlar, arxitektura va muhandislik yechimlari (poyga himoyasi, idempotentlik, real vaqt).
- **Demo video va GIF'lar.** Playwright skripti ularni avtomatik yozib oladi.
- **Arzon deploy.** Bitta kichik VPS va bitta domen ishlatiladi. Har kecha soat 04:00 da demo ma'lumotlar tozalanib, boshlang'ich holatga qaytadi.

Ochiq maslahat: portfolioda 4 ta chala ilovadan ko'ra 2–3 ta silliq ishlaydigan ilova kuchliroq ko'rinadi. Vaqt yetmasa, 10-bosqichni (admin panel) qoldiring va Django admin bilan cheklaning. Mijoz ilovasi, kassa doskasi va avtopilot esa mukammal bo'lsin.

Quyidagi bo'limlar to'liq production rejasini tasvirlaydi. Loyiha keyinchalik haqiqiy mijozga sotilsa, ular kerak bo'ladi.

## 1. Tizim nimalardan iborat

| Ilova | Kim ishlatadi | Nima qiladi |
|---|---|---|
| **Mijoz ilovasi** (PWA, telefon) | mijoz | menyu, savat, xaritadan manzil tanlash, buyurtma berish, buyurtmani jonli kuzatish |
| **Kuryer ilovasi** (PWA, telefon) | kuryer | `Ishdaman` rejimi, `Olaman` tugmasi bilan buyurtma olish, yetkazish, to'lov qabul qilish, qo'lidagi naqdni ko'rish |
| **Kassa (POS)** (sensorli ekran, Chrome kiosk) | kassir, oshxona | onlayn buyurtmani qabul qilish, zal va olib ketish savdosi, to'lov, chek chop etish, smena; `/kitchen` sahifasi oshxona ekrani bo'lib xizmat qiladi |
| **Admin panel** (kompyuter) | menejer, admin | menyu, stop-list, xaritadagi zonalar, xodimlar, aksiyalar, hisobotlar, sozlamalar |
| **Backend** | — | Django API, WebSocket orqali real vaqt, Telegram bot, bildirishnomalar |

Buyurtma qanday yuradi:

```
Mijoz buyurtma beradi ─► Kassada "Yangi" (≤3 s, ovoz bilan) ─► Kassir "Qabul qilish (25 daq)"
   ─► Oshxona ekrani: "Tayyorlanmoqda" ─► Kuryer "Olaman" (faqat bitta kuryer oladi)
   ─► Oshxona "Tayyor" ─► Kuryer "Oshxonadan oldim" ─► mijoz xaritada kuryerni ko'radi
   ─► "Mijozga yetkazdim" + to'lov ─► kuryer naqdni kassaga topshiradi ─► hisobotda ko'rinadi
```

## 2. Stek

- **Backend:** Python 3.12, Django 5.2, DRF, PostgreSQL, Redis, Channels (WebSocket), Celery, aiogram 3 (Telegram bot).
- **Frontend:** React 19 + TypeScript + Vite. Uslublar oddiy CSS'da yoziladi (CSS Modules + CSS o'zgaruvchilari), Tailwind va tayyor UI kutubxonalar ishlatilmaydi. Mijoz, kuryer va kassa ilovalari PWA bo'ladi, ya'ni ularni Play Market'siz telefonga yoki kompyuterga o'rnatish mumkin.
- **Infra:** Docker Compose, GitHub Actions, bitta VPS va HTTPS.

Nega mobil ilovalar React Native emas, PWA: siz React va CSS dedingiz. PWA'da bitta kod bazasi bo'ladi, store'ga chiqarish shart emas va yangilanishlar darhol yetib boradi. Kamchiligi bor: ekran qulflanganda kuryer joylashuvi yuborilmaydi. Keyinroq Capacitor bilan "o'rab", Play Market'ga ham chiqarsa bo'ladi.

## 3. Dizayn konsepsiyasi: "Zamonaviy dasturxon"

To'liq tavsif `docs/DESIGN.md` faylida. Qisqacha:
- **Ranglar:** non rangidagi krem fon, asosiy amallar uchun terrakota (#E4572E), aksent sifatida Rishton kobalt ko'ki (#1F4E9A).
- **Shriftlar:** sarlavhalar, narxlar va buyurtma raqamlari uchun keng va qalin Unbounded, matn uchun Manrope. Ikkalasida ham o' va g' harflari to'g'ri chiqadi.
- **O'ziga xos elementlar:** taomlar dumaloq "lagan" ichida (tepadan suratga olingan); buyurtma raqami atrofida to'lib boradigan **holat halqasi**; suzuvchi savat tugmasi `Savat · 3 · 83 000 so'm`; juda oz joyda, xira holda ishlatiladigan milliy naqsh.
- **Soddalik qoidalari:** har ekranda bitta asosiy tugma bo'ladi, navigatsiya ko'pi bilan 2 daraja, tugmalar kamida 48 px (kassada 64 px), holatlar faqat rang bilan emas, so'z bilan ham ko'rsatiladi.
- **Mavzular:** kassa va oshxona ekrani qorong'i mavzuda, qolgan ilovalar yorug' mavzuda.

## 4. Paket tarkibi

```
qozon-prompt-pack/
  README.md            ← shu fayl (o'zbekcha)
  CLAUDE.md            ← loyiha xotirasi: repo ildiziga qo'yiladi, Claude Code uni har safar o'qiydi
  docs/
    SPEC.md            ← to'liq texnik topshiriq: ekranlar, matnlar, qoidalar, holatlar, API, test ssenariysi
    DESIGN.md          ← dizayn tizimi: ranglar, shriftlar, komponentlar
  prompts/             ← Claude Code'ga ketma-ket beriladigan 15 ta prompt (14 — portfolio demo)
```

Kod repo'si quyidagicha tuziladi (bu ish 00-bosqichda bajariladi):
```
backend/   config/  apps/{accounts, restaurant, menu, delivery, promo, orders, payments, pos, notifications, sync, reports}
frontend/  apps/{customer, courier, pos, admin}   packages/{ui, api, i18n, config}
infra/     docker-compose, nginx, CI
docs/      SPEC, DESIGN, PROGRESS, DECISIONS, ARCHITECTURE, ...
```

## 5. Bosqichlar

| # | Bosqich | Natija | Taxminiy vaqt* |
|---|---|---|---|
| 00 | Bootstrap | monorepo, Docker, CI, 4 ta bo'sh ilova ishga tushadi | 1 kun |
| 01 | Dizayn tizimi | `packages/ui`: tokenlar, barcha komponentlar, `/styleguide` sahifasi | 2–3 kun |
| 02 | Ma'lumotlar modeli | barcha jadvallar, Django admin, demo ma'lumotlar (`make seed`) | 1–2 kun |
| 03 | Avtorizatsiya | SMS-kod (OTP), xodim logini, kassa PIN kodi, rollar | 1–2 kun |
| 04 | Menyu va zonalar API | menyu, stop-list, zona bo'yicha yetkazish narxi, promokod | 2 kun |
| 05 | Buyurtmalar va real vaqt | holatlar mashinasi, kuryer olishi (poyga himoyasi bilan), WebSocket | 3–4 kun |
| 06 | To'lovlar va naqd | bo'lib to'lash, kuryerdagi naqd hisobi, smena, X/Z-hisobot | 2–3 kun |
| 07 | Mijoz ilovasi | to'liq PWA, xarita, kuzatuv | 5–7 kun |
| 08 | Kuryer ilovasi | PWA, to'lov, joylashuv yuborish | 3–4 kun |
| 09 | Kassa va oshxona ekrani | sensorli POS, chek va oshxona cheki, stollar | 5–7 kun |
| 10 | Admin panel | menyu, zonalar xaritada, hisobotlar (CSV/XLSX) | 4–6 kun |
| 11 | Integratsiyalar | Telegram bot, Web Push, SMS, onlayn to'lov (ixtiyoriy), fiskal uchun tayyor joy | 3–5 kun |
| 12 | Kassa oflayn | internet bo'lmaganda ham zal savdosi ishlaydi va keyin sinxronlanadi | 3–4 kun |
| 13 | Yakuniy tekshiruv va deploy | to'liq E2E test, xavfsizlik, zaxira nusxa, VPS'ga chiqarish, qo'llanmalar | 3–5 kun |

\* Vaqt bitta dasturchi Claude Code bilan ishlab, har bosqichni o'zi tekshirgan holat uchun hisoblangan. **Jami taxminan 2–3 oy.** Birinchi haqiqiy sinov buyurtmasini 07–09-bosqichlardan keyin, ya'ni taxminan 5–7 haftada berish mumkin. Bunda admin vazifalarini vaqtincha Django admin bajaradi.

## 6. Qanday ishga tushirish kerak

1. Bo'sh git repo yarating. Unga `CLAUDE.md` va `docs/` papkasini ko'chiring va commit qiling.
2. Repo papkasida Claude Code'ni oching.
3. **Har bir bosqich uchun:**
   - Yangi sessiya oching yoki `/clear` buyrug'ini bering.
   - `prompts/NN-....md` faylining butun matnini nusxalab qo'ying.
   - Claude avval reja taklif qiladi. Uni o'qing va kerak bo'lsa tuzating, keyin "OK" deng.
   - Ish tugagach, prompt oxiridagi **Verify** bo'limidagi buyruqlarni o'zingiz ishga tushiring.
   - Hammasi to'g'ri bo'lsa, commit qiling: `git commit -m "phase-05: orders & realtime"`.
4. **Bosqichlarni o'tkazib yubormang.** Keyingi promptlar oldingilari tayyor deb hisoblaydi. Biror qabul mezoni bajarilmasa, xato chiqishini Claude'ga qaytarib bering va tuzattiring.
5. Sessiyalar orasidagi ko'prik vazifasini `docs/PROGRESS.md` bajaradi. Claude uni har bosqich oxirida yangilaydi.
6. **Parallel ishlash:** 06-bosqichdan keyin 07, 08, 09 va 10 bir-biriga bog'liq emas. Ularni alohida `git worktree`'larda bir vaqtda yurgizish mumkin.
7. Har bir promptda **Acceptance criteria** bo'limi bor. Unda aniq raqamlar keltirilgan (masalan, `#101`, `93 000 so'm`, `47 300 so'm`), shuning uchun natija to'g'ri yoki noto'g'riligini aniq tekshirsa bo'ladi.

## 7. Test ssenariysi (hammasi shunga tekshiriladi)

1. Nodirbek Osh (45 000), Somsa × 2 (24 000) va Coca-Cola (14 000) buyurtma qiladi. Yetkazish 10 000 so'm, jami **93 000 so'm**. Buyurtmaga **#101** raqami beriladi.
2. Buyurtma kassada 3 soniya ichida paydo bo'ladi. Kassir uni 25 daqiqaga qabul qiladi, oshxona ekrani #101 ni ko'rsatadi.
3. Ikki kuryer bir vaqtda `Olaman` ni bosadi. Buyurtmani faqat bittasi (Jasur) oladi.
4. Oshxona `Tayyor` ni bosadi. Jasur buyurtmani olib ketadi, mijoz uni xaritada ko'radi.
5. Mijoz 100 000 so'm beradi, qaytim **7 000 so'm**. Jasurning qo'lidagi naqd 93 000 so'm bo'ladi.
6. Zalda, Stol 4 da: Lag'mon va Choy 43 000 so'm, xizmat haqi 10% bilan **47 300 so'm**, plastik orqali to'lanadi.
7. Jasur 93 000 so'mni kassaga topshiradi, uning hisobi 0 ga tushadi.
8. Manti stop-listga qo'yiladi va mijoz ilovasida 5 soniya ichida `Tugadi` deb ko'rinadi.
9. Kunlik hisobot: tushum **140 300 so'm**, shundan naqd 93 000, karta 47 300.

## 8. Ochiq baho va xavflar

- **Hajm katta.** 4 ta ilova va real vaqt tizimi bir kishi uchun bir necha oylik ish. Claude Code yordami bilan ham har bosqichni o'zingiz tekshirishingiz kerak, aks holda xatolar keyingi bosqichlarga o'tib to'planadi.
- **Tejamli yo'l kerak bo'lsa:** avval 00–09-bosqichlarni qiling, admin vazifalarini vaqtincha Django admin'da bajaring. 10–12-bosqichlarni ishga tushgandan keyin qo'shasiz.
- **Bitta oshxona uchun foydasi.** Bunday tizim bitta oshxonaga qimmatga tushadi. Uni bir nechta oshxonaga sotish (SaaS) rejasi bo'lsa, ancha mantiqli. Shu sababli har bir jadvalda `restaurant_id` bor, keyin ko'p filialli tizimga aylantirish oson bo'ladi.
- **Fiskal chek.** O'zbekistonda restoranlar uchun onlayn-kassa va fiskal talablar bor va ular o'zgarib turadi. Ishga tushirishdan oldin soliq organi yoki sertifikatlangan provayder bilan aniqlashtiring. Promptlarda buning uchun tayyor joy qoldirilgan, lekin API taxmin qilib yozilmagan.
- **Tashqi xizmatlar:** SMS (masalan, Eskiz), Yandex Maps kaliti, Click yoki Payme bilan shartnoma va kalitlar kerak bo'ladi. Promptlar Claude'dan ularning hozirgi rasmiy hujjatlarini o'qib, keyin kod yozishni talab qiladi.
- **Printer.** Chek chop etish Chrome'ning `--kiosk-printing` rejimi orqali ishlaydi. Har xil termal printerlarni oldindan sinab ko'ring.
- **Kuryer joylashuvi.** PWA'da ekran yoqiq turgandagina yuboriladi. Bu v1 uchun yetarli.

## 9. Standart qilib tanlangan narsalar

Bularni xohlasangiz o'zgartirsa bo'ladi:
- **Shahar:** Toshkent. Demo zonalar taxminiy chizilgan, ularni admin paneldagi haqiqiy xaritada qayta chizasiz.
- **To'lov:** naqd, karta va Click kuryerga yetkazib berishda to'lanadi. Onlayn to'lov 11-bosqichda, flag orqali yoqiladi.
- **Tillar:** mijoz ilovasi o'zbekcha (asosiy) va ruscha. Xodimlar ilovalari o'zbekcha.
- **Stop-list:** ingredient bo'yicha ombor hisobi v1'da yo'q, taomlar faqat "bor / tugadi" deb belgilanadi.
