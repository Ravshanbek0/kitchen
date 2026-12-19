from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.accounts.models import Customer, Restaurant, Table


class OrderTransitionError(Exception):
    """Buyurtma holatini noto'g'ri o'zgartirishga urinilganda ko'tariladi."""

    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class Order(models.Model):
    class OrderType(models.TextChoices):
        DELIVERY = "delivery", "Yetkazib berish"
        PICKUP = "pickup", "Olib ketish"
        DINE_IN = "dine_in", "Restoranda"

    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Naqd pul"
        CARD = "card", "Karta"
        MIXED = "mixed", "Aralash"
        CLICK = "click", "Click"
        PAYME = "payme", "Payme"

    class Status(models.TextChoices):
        PLACED = "placed", "Yangi buyurtma"
        PREPARING = "preparing", "Tayyorlanmoqda"
        READY = "ready", "Tayyor"
        PICKED_UP = "picked_up", "Afitsant oldi"
        ACCEPTED = "accepted", "Kuryer tayinlandi"
        ON_THE_WAY = "on_the_way", "Yo'lda"
        DELIVERED = "delivered", "Yetkazib berildi"
        CANCELLED = "cancelled", "Bekor qilindi"

    # Mijozga/kuryerga/adminga ko'rinadigan qisqa raqam, masalan "QZ-5001".
    order_id = models.CharField(max_length=20, unique=True, editable=False, blank=True)

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="orders")
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, related_name="orders", null=True, blank=True)

    order_type = models.CharField(max_length=10, choices=OrderType.choices, default=OrderType.DELIVERY)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PLACED)

    customer_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=30)
    address = models.CharField(max_length=255, blank=True, default="")
    note = models.TextField(blank=True, default="")

    payment_method = models.CharField(max_length=10, choices=PaymentMethod.choices, default=PaymentMethod.CASH)
    payment_status = models.CharField(max_length=80, blank=True, default="")
    # True — buyurtma to'langan (yetkazib berish, olib ketish, yoki stolning hisobi to'liq
    # yopilgan). False — stolga ochilgan, hali kassada (to'liq) yopilmagan hisob.
    is_paid = models.BooleanField(default=True)
    # Stol hisobini qisman/aralash to'lashda shu buyurtmaga hozirgacha qancha to'langanini
    # kuzatish uchun (is_paid=True bo'lguncha total'ga yetguncha oshib boradi).
    paid_amount = models.PositiveIntegerField(default=0)
    # Afitsant ilovasi har yuborishda o'zi generatsiya qiladigan bir martalik token — tarmoq
    # uzilib, tugma ikki marta bosilsa ham bitta buyurtma yaratilishini kafolatlaydi (idempotentlik).
    client_token = models.CharField(max_length=64, blank=True, default="")

    table = models.ForeignKey(Table, on_delete=models.SET_NULL, related_name="orders", null=True, blank=True)
    waiter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="waited_orders", null=True, blank=True
    )

    # Savatdagi mahsulotlar: [{"id":1,"name":"...","price":32000,"quantity":2}, ...]
    items = models.JSONField(default=list)

    subtotal = models.PositiveIntegerField(default=0)
    delivery_fee = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField(default=0)

    courier = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="assigned_orders", null=True, blank=True
    )
    # Kim qabul qilib tayyorlashni boshlagan (oshxona xodimi) va kim yakuniy topshirishni
    # tasdiqlagan (afitsant — restoranda, kassir — olib ketishda) — har bir amalni kim
    # bajarganini kuzatish uchun.
    prepared_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="prepared_orders", null=True, blank=True
    )
    handed_over_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="handed_over_orders", null=True, blank=True
    )
    # Restoranda (dine_in) buyurtmasini afitsant oshxona peshtaxtasidan jismonan qachon va kim
    # olganini alohida kuzatish uchun — "Tayyor" (oshxonada kutilmoqda) va "mijozga topshirildi"
    # orasidagi oraliq bosqich, hisobdorlik va kechikishni aniqlash uchun kerak.
    picked_up_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="picked_up_orders", null=True, blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True)
    on_the_way_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["client_token"], condition=~models.Q(client_token=""), name="unique_nonempty_client_token"
            )
        ]

    def __str__(self):
        return f"{self.order_id} — {self.customer_name}"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and not self.order_id:
            # Avval pk beriladi, keyin undan o'qiladigan buyurtma raqami yoziladi.
            self.order_id = f"QZ-{5000 + self.pk}"
            super().save(update_fields=["order_id"])

    # ---- Holat o'tishlari ----

    def accept(self, courier_user):
        """Kuryer buyurtmani o'z zimmasiga oladi — oshxona hali tayyorlayotgan bo'lsa ham."""
        if self.order_type != self.OrderType.DELIVERY:
            raise OrderTransitionError("Bu buyurtma yetkazib berish turi emas", 400)
        if self.status not in (self.Status.PLACED, self.Status.PREPARING, self.Status.READY):
            raise OrderTransitionError("Bu buyurtma allaqachon qabul qilingan", 409)
        self.status = self.Status.ACCEPTED
        self.courier = courier_user
        self.accepted_at = timezone.now()
        self.save()

    # Oshxona/kassir boshqaradigan bosqichlar ("Olib ketish" uchun READY'dan keyin
    # to'g'ridan-to'g'ri topshiriladi — kassir bitta harakatda oladi va mijozga beradi;
    # "Yetkazib berish" uchun esa READY'dan keyingi qadamni kuryer o'zi accept() orqali oladi).
    _KITCHEN_TRANSITIONS = {
        Status.PLACED: Status.PREPARING,
        Status.PREPARING: Status.READY,
        Status.READY: Status.DELIVERED,
    }
    # "Restoranda" (dine_in) uchun alohida: afitsant avval oshxonadan tayyor taomni oladi
    # (READY -> PICKED_UP, hisobdorlik va kechikishni kuzatish uchun), keyin mijozga topshiradi.
    _DINE_IN_TRANSITIONS = {
        Status.PLACED: Status.PREPARING,
        Status.PREPARING: Status.READY,
        Status.READY: Status.PICKED_UP,
        Status.PICKED_UP: Status.DELIVERED,
    }
    # Kuryer boshqaradigan bosqichlar.
    _COURIER_TRANSITIONS = {
        Status.ACCEPTED: Status.ON_THE_WAY,
        Status.ON_THE_WAY: Status.DELIVERED,
    }
    _TIMESTAMP_FIELD = {
        Status.PICKED_UP: "picked_up_at",
        Status.ON_THE_WAY: "on_the_way_at",
        Status.DELIVERED: "delivered_at",
        Status.CANCELLED: "cancelled_at",
    }

    def advance(self, next_status, staff_user=None, is_courier=False):
        if next_status not in self.Status.values:
            raise OrderTransitionError("Noma'lum holat", 400)

        if next_status == self.Status.CANCELLED:
            if self.status in (self.Status.DELIVERED, self.Status.CANCELLED):
                raise OrderTransitionError("Bu buyurtmani bekor qilib bo'lmaydi", 409)
            self.status = self.Status.CANCELLED
            self.cancelled_at = timezone.now()
            self.save()
            if self.table_id:
                # Stolning oxirgi ochiq buyurtmasi ham bekor qilinsa, stol bo'shab qoladi — eski
                # "hisob so'ralgan" belgisi keyingi mehmonga meros bo'lib qolmasin.
                still_open = (
                    Order.objects.filter(table_id=self.table_id, is_paid=False)
                    .exclude(status=self.Status.CANCELLED)
                    .exists()
                )
                if not still_open and self.table.payment_requested:
                    self.table.payment_requested = False
                    self.table.save(update_fields=["payment_requested"])
            return

        if is_courier:
            if staff_user and self.courier_id != staff_user.id:
                raise OrderTransitionError("Bu buyurtma sizga biriktirilmagan", 403)
            expected_next = self._COURIER_TRANSITIONS.get(self.status)
        else:
            if next_status == self.Status.DELIVERED and self.order_type == self.OrderType.DELIVERY:
                raise OrderTransitionError("Yetkazib berish buyurtmasini faqat kuryer yakunlaydi", 409)
            transitions = self._DINE_IN_TRANSITIONS if self.order_type == self.OrderType.DINE_IN else self._KITCHEN_TRANSITIONS
            expected_next = transitions.get(self.status)

        if expected_next != next_status:
            raise OrderTransitionError(
                f'"{self.get_status_display()}" holatidan bu holatga o\'tib bo\'lmaydi', 409
            )
        self.status = next_status
        if next_status in self._TIMESTAMP_FIELD:
            setattr(self, self._TIMESTAMP_FIELD[next_status], timezone.now())
        if not is_courier and staff_user:
            if next_status == self.Status.PREPARING:
                self.prepared_by = staff_user
            elif next_status == self.Status.PICKED_UP:
                self.picked_up_by = staff_user
            elif next_status == self.Status.DELIVERED:
                self.handed_over_by = staff_user
        self.save()

        if next_status == self.Status.PREPARING:
            # Oshxona taomni tayyorlashni boshlagan payt — aynan shu lahzada xomashyo sarflanadi,
            # shuning uchun ombordan yechish ham shu yerda, buyurtma manbasidan qat'i nazar
            # (mijoz ilovasi, kassa yoki afitsant) markazlashgan tarzda amalga oshiriladi.
            from apps.inventory.services import consume_stock_for_order

            consume_stock_for_order(self)

    # ---- Mahsulot darajasidagi tayyorlik ----

    def set_item_ready(self, index, ready, staff_user=None):
        """Savatdagi bitta mahsulotni "tayyor"/"tayyor emas" deb belgilaydi. Faqat oshxona
        "Tayyorlanmoqda" bosqichida ishlaydi — barcha mahsulotlar tayyor bo'lgan zahoti
        buyurtmaning o'zi avtomatik "Tayyor" holatiga o'tadi (qo'lda alohida tugma kerak emas)."""
        if self.status != self.Status.PREPARING:
            raise OrderTransitionError("Avval buyurtmani tayyorlashga qabul qiling", 409)
        items = list(self.items or [])
        if index < 0 or index >= len(items):
            raise OrderTransitionError("Mahsulot topilmadi", 404)
        items[index] = {**items[index], "ready": bool(ready)}
        self.items = items
        self.save(update_fields=["items"])
        if items and all(bool(i.get("ready")) for i in items):
            self.advance(self.Status.READY, staff_user)
