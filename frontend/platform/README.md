# QOZON — Platform panel

Platforma egasi (siz) uchun: yangi restoranlarni ro'yxatdan o'tkazish (restoran +
uning birinchi admin hisobini bitta formada yaratadi), barcha restoranlar
ro'yxatini statistika bilan ko'rish, faollashtirish/to'xtatish va asosiy
ma'lumotlarini tahrirlash.

Boshqa ilovalardan (customerApp, delivery, kassa, waiter, admin) farqli —
bitta restoranga emas, butun platformaga tegishli. Backendda alohida
`is_superuser` huquqiga asoslangan (`IsPlatformOwner`).

```bash
cd frontend/platform
npm install
npm run dev   # http://localhost:5178
```

Kirish (demo — productionda albatta almashtiring):

```
login: platform_owner
parol: platform12345
```

Agar hisob mavjud bo'lmasa, backend papkasida yarating:

```bash
cd backend
python manage.py seed_platform_owner
```

QOZON dizayn tizimi (DM Sans + Manrope, terracotta / olive / ink ranglari) —
boshqa ilovalar bilan bir xil uslubda, lekin alohida (ink rangli) top-bar bilan.
