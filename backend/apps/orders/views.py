from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Q, Sum, Value
from django.db.models.fields import BooleanField
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.models import Profile, Table
from apps.accounts.permissions import (
    IsCashierOrAdmin,
    IsCourier,
    IsKitchenOrAdmin,
    IsRestaurantAdmin,
    IsStaff,
    IsWaiter,
)
from apps.accounts.serializers import TableSerializer
from apps.payments.models import Payment

from .models import Order, OrderTransitionError
from .serializers import OrderCreateSerializer, OrderSerializer, PosOrderCreateSerializer, WaiterOrderCreateSerializer


def _sync_cash_payment(order):
    """`is_paid=True` bilan yaratilgan (onlayn mijoz yoki POS tezkor) buyurtmalarda
    `paid_amount`ni `total`ga tenglashtiradi va — faqat naqd pul uchun, chunki Click/Payme
    hali ulanmagan — `apps.payments.Payment` audit yozuvini yaratadi. Shu orqali
    "to'langan" deb belgilangan har bir buyurtma haqiqatda ham summasi, ham audit izi
    bilan mos keladi. `order.payments.exists()` tekshiruvi idempotent qiladi — qayta
    chaqirilsa ham ikkinchi marta yozuv yaratilmaydi."""
    if not order.is_paid:
        return
    update_fields = []
    if order.paid_amount != order.total:
        order.paid_amount = order.total
        update_fields.append("paid_amount")
    if order.payment_method == Order.PaymentMethod.CASH and not order.payments.exists():
        from apps.payments.providers import get_provider

        get_provider("cash").initiate(order)
    if update_fields:
        order.save(update_fields=update_fields)


class OrderViewSet(viewsets.ModelViewSet):
    """
    /api/orders/                 GET (xodim, o'z restoraniga scoped; ?status=placed,accepted), POST (mijoz, ochiq)
    /api/orders/pos/             POST — kassir/admin, OTP'siz to'g'ridan-to'g'ri buyurtma yaratish
    /api/orders/<order_id>/      GET — shu restoran xodimi (JWT) YOKI ?token=<customerToken> bilan
                                  aynan shu buyurtmani yaratgan mijozning o'zi (boshqasiniki ko'rinmaydi)
    /api/orders/<order_id>/accept/   POST — faqat kuryer (JWT)
    /api/orders/<order_id>/status/   POST {status} — kuryer (yetkazib berish) yoki kassir/admin (oshxona bosqichlari)
    """

    queryset = Order.objects.select_related("restaurant", "courier__profile", "waiter__profile", "prepared_by__profile", "picked_up_by__profile", "handed_over_by__profile").all()
    lookup_field = "order_id"
    lookup_value_regex = r"[^/]+"
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if self.action in ("create", "retrieve"):
            return [AllowAny()]
        if self.action in ("accept", "decline", "earnings"):
            return [IsCourier()]
        if self.action == "create_table_order":
            return [IsWaiter()]
        if self.action == "item_status":
            return [IsKitchenOrAdmin()]
        if self.action == "create_pos_order":
            return [IsCashierOrAdmin()]
        return [IsStaff()]

    def get_serializer_class(self):
        return OrderCreateSerializer if self.action == "create" else OrderSerializer

    def get_queryset(self):
        qs = Order.objects.select_related("restaurant", "courier__profile", "waiter__profile", "prepared_by__profile", "picked_up_by__profile", "handed_over_by__profile").all()
        if self.action == "retrieve":
            # order_id ketma-ket va taxmin qilish oson ("QZ-5001", "QZ-5002", ...), shuning uchun
            # buyurtma ID'sining o'zi kirish huquqi hisoblanmaydi: faqat (a) shu restoran xodimi
            # (JWT bilan), yoki (b) ?token=... aynan shu buyurtmaning customer.token'iga mos
            # kelganda ko'rinadi. Aks holda mos kelmaydi — natija bo'sh queryset (404), boshqa
            # restoran yoki boshqa mijozning buyurtmasini ko'rib bo'lmaydi.
            profile = getattr(self.request.user, "profile", None)
            # Afzal: X-Customer-Token sarlavhasi (server/proksi loglarida ko'rinmaydi).
            # ?token= query-parametri eski mijozlar bilan moslik uchun hali ham qabul qilinadi.
            token = self.request.headers.get("X-Customer-Token") or self.request.query_params.get("token")
            allow = Q(pk__in=[])
            if profile:
                allow |= Q(restaurant_id=profile.restaurant_id)
            if token:
                allow |= Q(customer__token=token, customer__token_expires_at__gt=timezone.now())
            return qs.filter(allow)
        profile = getattr(self.request.user, "profile", None)
        if not profile:
            return qs.none()
        qs = qs.filter(restaurant_id=profile.restaurant_id)
        if profile.role == Profile.Role.COURIER:
            # Oshxona hali qabul qilmagan (PLACED) buyurtma kuryerga umuman ko'rinmaydi — mijoz
            # -> oshxona qabul qiladi -> shundan keyingina kuryerga ochiladi. O'zining allaqachon
            # qabul qilgan (ACCEPTED/ON_THE_WAY) buyurtmasi bunga kirmaydi, chunki u endi PLACED
            # emas, shuning uchun bu cheklov faqat hali hech kimga tegishli bo'lmagan yangi
            # buyurtmalarga ta'sir qiladi.
            qs = qs.exclude(status=Order.Status.PLACED)
            # Bu kuryer rad etgan ochiq buyurtmalar endi uning ro'yxatida ko'rinmaydi —
            # boshqa kuryerlarga esa hali ham ochiq bo'lib qoladi.
            qs = qs.exclude(
                declined_couriers=self.request.user,
                status__in=(Order.Status.PREPARING, Order.Status.READY),
            )
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status__in=status_param.split(","))
        # ?since=<ISO datetime> — faqat shu vaqtdan keyin yaratilgan buyurtmalar. Jonli ekranlar
        # (kassa/oshxona/afitsant, har 3 soniyada so'raladi) shu orqali faqat so'nggi kunlarni
        # so'rab, restoranning butun tarixini har safar qayta yuklab olishdan saqlanadi.
        since_param = self.request.query_params.get("since")
        if since_param:
            since_dt = parse_datetime(since_param)
            if since_dt:
                qs = qs.filter(created_at__gte=since_dt)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        _sync_cash_payment(order)
        return Response(OrderSerializer(order).data, status=201)

    @action(detail=False, methods=["post"], url_path="pos")
    def create_pos_order(self, request):
        """POST /api/orders/pos/ — kassir/admin tomonidan to'g'ridan-to'g'ri (OTP'siz) buyurtma yaratish."""
        serializer = PosOrderCreateSerializer(data=request.data, context={"restaurant": request.user.profile.restaurant})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        _sync_cash_payment(order)
        return Response(OrderSerializer(order).data, status=201)

    @action(detail=False, methods=["post"], url_path="table")
    def create_table_order(self, request):
        """POST /api/orders/table/ — afitsant stolga yangi (kassada hali yopilmagan) buyurtma ochadi."""
        serializer = WaiterOrderCreateSerializer(
            data=request.data, context={"restaurant": request.user.profile.restaurant, "waiter": request.user}
        )
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        # clientToken orqali bir xil so'rov takrorlansa (masalan tarmoq tormozlab tugma qayta
        # bosilgan bo'lsa), yangi buyurtma yaratilmaydi — mavjudi 200 bilan qaytariladi.
        is_duplicate = getattr(order, "is_duplicate_submission", False)
        return Response(OrderSerializer(order).data, status=200 if is_duplicate else 201)

    @action(detail=True, methods=["post"])
    def accept(self, request, order_id=None):
        order = self.get_object()
        if order.restaurant_id != request.user.profile.restaurant_id:
            return Response({"error": "Bu buyurtma boshqa restoranga tegishli"}, status=403)
        try:
            # Qatorni qulflab, holatni qayta bazadan o'qiymiz — shu orqali ikki kuryer bir
            # vaqtda "Qabul qilish"ni bossa, ikkalasi ham "bo'sh" deb o'ylab qolmaydi.
            with transaction.atomic():
                order = Order.objects.select_for_update().get(pk=order.pk)
                order.accept(request.user)
        except OrderTransitionError as exc:
            return Response({"error": exc.message}, status=exc.status_code)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=["post"])
    def decline(self, request, order_id=None):
        """Kuryer bu buyurtmani o'z ro'yxatidan rad etadi — boshqa kuryerlarga hali ham ochiq
        qoladi, faqat shu kuryer uchun bekor qilinadi."""
        order = self.get_object()
        if order.restaurant_id != request.user.profile.restaurant_id:
            return Response({"error": "Bu buyurtma boshqa restoranga tegishli"}, status=403)
        if order.order_type != Order.OrderType.DELIVERY:
            return Response({"error": "Bu buyurtma yetkazib berish turi emas"}, status=400)
        if order.status not in (Order.Status.PREPARING, Order.Status.READY):
            return Response({"error": "Bu buyurtmani endi rad etib bo'lmaydi"}, status=409)
        order.declined_couriers.add(request.user)
        return Response(OrderSerializer(order).data)

    @action(detail=False, methods=["get"])
    def earnings(self, request):
        """GET /api/orders/earnings/ — shu kuryerning bugungi/kechagi daromadi, soatlik
        taqsimoti va so'nggi yetkazmalari tarixi (hammasi `delivered` buyurtmalardan)."""
        courier = request.user
        delivered = Order.objects.filter(
            restaurant_id=courier.profile.restaurant_id, courier=courier, status=Order.Status.DELIVERED
        )

        now = timezone.localtime()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        yesterday_start = today_start - timedelta(days=1)

        today_orders = list(delivered.filter(delivered_at__gte=today_start, delivered_at__lt=today_start + timedelta(days=1)))
        yesterday_total = delivered.filter(
            delivered_at__gte=yesterday_start, delivered_at__lt=today_start
        ).aggregate(amount=Sum("delivery_fee"))["amount"] or 0

        today_total = sum(o.delivery_fee for o in today_orders)
        today_count = len(today_orders)
        today_average = round(today_total / today_count) if today_count else 0
        change_percent = (
            round((today_total - yesterday_total) / yesterday_total * 100, 1) if yesterday_total else None
        )

        hourly_buckets = {}
        for order in today_orders:
            local_dt = timezone.localtime(order.delivered_at)
            hourly_buckets[local_dt.hour] = hourly_buckets.get(local_dt.hour, 0) + order.delivery_fee
        hourly = [{"hour": f"{h:02d}:00", "amount": hourly_buckets.get(h, 0)} for h in range(9, 23)]

        history = [
            {"id": o.order_id, "deliveredAt": timezone.localtime(o.delivered_at).isoformat(), "amount": o.delivery_fee}
            for o in delivered.order_by("-delivered_at")[:20]
        ]

        return Response({
            "today": {"amount": today_total, "count": today_count, "average": today_average},
            "yesterday": {"amount": yesterday_total},
            "changePercent": change_percent,
            "hourly": hourly,
            "history": history,
        })

    @action(detail=True, methods=["post"], url_path="status")
    def set_status(self, request, order_id=None):
        order = self.get_object()
        if order.restaurant_id != request.user.profile.restaurant_id:
            return Response({"error": "Bu buyurtma boshqa restoranga tegishli"}, status=403)
        role = request.user.profile.role
        target = request.data.get("status")
        is_courier = role == Profile.Role.COURIER

        # Oshxona bosqichlari (qabul qilish / tayyor deb belgilash) — faqat oshxona xodimi
        # yoki admin; kassir buni faqat kuzatadi, o'zgartira olmaydi.
        if not is_courier and target in (Order.Status.PREPARING, Order.Status.READY):
            if role not in (Profile.Role.KITCHEN, Profile.Role.RESTAURANT_ADMIN):
                return Response({"error": "Faqat oshxona xodimi tayyorlash bosqichini boshqaradi"}, status=403)

        # Bekor qilish — to'lov/mijoz bilan bog'liq qaror, shuning uchun oshxona xodimi va
        # omborchiga ruxsat berilmaydi (ularning buyurtma bilan bevosita aloqasi yo'q);
        # afitsant esa faqat stol (dine_in) buyurtmasini bekor qila oladi, yetkazib
        # berish/olib ketish buyurtmalariga aralasha olmaydi.
        if not is_courier and target == Order.Status.CANCELLED:
            if role in (Profile.Role.KITCHEN, Profile.Role.WAREHOUSE_KEEPER):
                return Response({"error": "Bu rolga buyurtmani bekor qilish ruxsat etilmagan"}, status=403)
            if role == Profile.Role.WAITER and order.order_type != Order.OrderType.DINE_IN:
                return Response({"error": "Afitsant faqat stol buyurtmasini bekor qila oladi"}, status=403)

        # Afitsant tayyor taomni oshxona peshtaxtasidan olganini belgilaydi — faqat stol
        # buyurtmasida (dine_in) va faqat afitsant/admin.
        if not is_courier and target == Order.Status.PICKED_UP:
            if role not in (Profile.Role.WAITER, Profile.Role.RESTAURANT_ADMIN):
                return Response({"error": "Faqat afitsant buyurtmani oshxonadan olganini belgilaydi"}, status=403)

        # Topshirish (handover) — turi bo'yicha har xil xodim tasdiqlaydi: stol buyurtmasini
        # afitsant (o'z ilovasidan), olib ketishni esa kassir (hisobxonada mijozga topshirib).
        if not is_courier and target == Order.Status.DELIVERED:
            if order.order_type == Order.OrderType.DINE_IN and role not in (
                Profile.Role.WAITER, Profile.Role.RESTAURANT_ADMIN,
            ):
                return Response({"error": "Stol buyurtmasini faqat afitsant topshirilgan deb belgilaydi"}, status=403)
            if order.order_type == Order.OrderType.PICKUP and role not in (
                Profile.Role.CASHIER, Profile.Role.RESTAURANT_ADMIN,
            ):
                return Response({"error": "Mijozga topshirishni faqat kassir tasdiqlaydi"}, status=403)

        try:
            order.advance(target, request.user, is_courier=is_courier)
        except OrderTransitionError as exc:
            return Response({"error": exc.message}, status=exc.status_code)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=["post"], url_path="item-status")
    def item_status(self, request, order_id=None):
        """POST /api/orders/<order_id>/item-status/ {index, ready} — oshxona bitta mahsulotni
        tayyor/tayyor emas deb belgilaydi; barchasi tayyor bo'lsa, buyurtma avtomatik "Tayyor"ga o'tadi."""
        order = self.get_object()
        if order.restaurant_id != request.user.profile.restaurant_id:
            return Response({"error": "Bu buyurtma boshqa restoranga tegishli"}, status=403)
        try:
            index = int(request.data.get("index"))
        except (TypeError, ValueError):
            return Response({"error": "Noto'g'ri mahsulot"}, status=400)
        ready = bool(request.data.get("ready", True))
        try:
            order.set_item_ready(index, ready, request.user)
        except OrderTransitionError as exc:
            return Response({"error": exc.message}, status=exc.status_code)
        return Response(OrderSerializer(order).data)


_OPEN_ORDER_FILTER = Q(orders__is_paid=False) & ~Q(orders__status=Order.Status.CANCELLED)

# Stol hisobini yopish (settle/pay) uchun: afitsant taomni oshxonadan hali olmagan bo'lsa
# (placed/preparing/ready), kassir to'lovni yakunlay olmaydi — mijoz taomni olmasdan hisob
# yopilib, stol bo'shab qolishining oldini oladi.
_NOT_YET_PICKED_UP = (Order.Status.PLACED, Order.Status.PREPARING, Order.Status.READY)


def _unpicked_order_error(orders):
    pending = [o for o in orders if o.status in _NOT_YET_PICKED_UP]
    if pending:
        return Response(
            {"error": "Afitsant hali taomni oshxonadan olmagan — avval oshxonadan olib, keyin hisobni yoping"},
            status=409,
        )
    return None


class TableViewSet(viewsets.ModelViewSet):
    """
    /api/tables/                 GET (o'z restorani stollari, holati bilan), POST (admin — yangi stol)
    /api/tables/<id>/             PATCH/DELETE (admin)
    /api/tables/<id>/orders/      GET — shu stolning hali kassada yopilmagan buyurtmalari
    /api/tables/<id>/settle/      POST {paymentMethod} — kassir: stolni to'liq yopadi (to'lov qabul qilindi)
    /api/tables/<id>/pay/         POST {cashAmount, cardAmount} — qisman/aralash to'lov qabul qilish
    /api/tables/<id>/request-payment/  POST {requested} — "Hisob so'ralgan" belgisini qo'yish/olib tashlash
    /api/tables/<id>/transfer/    POST {targetTableId} — faol sessiyani boshqa (bo'sh) stolga ko'chirish
    """

    serializer_class = TableSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        # To'lovni qabul qilish/hisobni yopish — faqat kassir/admin (afitsant mustaqil yopa olmaydi).
        if self.action in ("settle", "pay"):
            return [IsCashierOrAdmin()]
        if self.action in ("list", "retrieve", "open_orders", "request_payment", "transfer"):
            return [IsStaff()]
        return [IsRestaurantAdmin()]

    def get_queryset(self):
        profile = getattr(self.request.user, "profile", None)
        if not profile:
            return Table.objects.none()
        qs = Table.objects.filter(restaurant_id=profile.restaurant_id, is_active=True).annotate(
            open_count=Count("orders", filter=_OPEN_ORDER_FILTER, distinct=True),
            open_total=Sum("orders__total", filter=_OPEN_ORDER_FILTER),
            open_paid=Sum("orders__paid_amount", filter=_OPEN_ORDER_FILTER),
            # Oshxona "Tayyor" deb belgilagan, lekin afitsant hali topshirmagan buyurtma bormi —
            # afitsant ilovasida stol ro'yxatida ham ko'rinib, darhol e'tibor jalb qilishi uchun.
            has_ready=Exists(
                Order.objects.filter(table=OuterRef("pk"), status=Order.Status.READY, is_paid=False)
            ),
        )
        if profile.role == Profile.Role.WAITER:
            # Afitsant ilovasida "menga biriktirilgan stollar" — shu afitsant o'zi faol
            # buyurtma ochgan stollar (alohida biriktirish modeli emas, mavjud Order.waiter'dan
            # hisoblanadi, shu bilan yangi jadval/holat kiritilmaydi).
            mine = Order.objects.filter(
                table=OuterRef("pk"), waiter=self.request.user, is_paid=False
            ).exclude(status=Order.Status.CANCELLED)
            qs = qs.annotate(assigned_to_me=Exists(mine))
        else:
            qs = qs.annotate(assigned_to_me=Value(False, output_field=BooleanField()))
        return qs

    def perform_create(self, serializer):
        serializer.save(restaurant=self.request.user.profile.restaurant)

    @action(detail=False, methods=["post"])
    def bulk(self, request):
        """POST /api/tables/bulk/ {count, startNumber?, zone?, capacity?} — N ta stolni birdaniga yaratadi."""
        restaurant = request.user.profile.restaurant
        try:
            count = int(request.data.get("count", 0))
        except (TypeError, ValueError):
            return Response({"error": "Stollar soni noto'g'ri"}, status=400)
        if count < 1 or count > 200:
            return Response({"error": "Stollar soni 1 dan 200 gacha bo'lishi kerak"}, status=400)

        zone = (request.data.get("zone") or "").strip()
        try:
            capacity = max(1, int(request.data.get("capacity") or 4))
        except (TypeError, ValueError):
            capacity = 4

        existing_numbers = set(Table.objects.filter(restaurant=restaurant).values_list("number", flat=True))
        start_number = request.data.get("startNumber")
        if start_number in (None, ""):
            numeric_existing = [int(n) for n in existing_numbers if n.isdigit()]
            cursor = (max(numeric_existing) + 1) if numeric_existing else 1
        else:
            try:
                cursor = int(start_number)
            except (TypeError, ValueError):
                return Response({"error": "Boshlang'ich raqam noto'g'ri"}, status=400)

        created = []
        with transaction.atomic():
            for _ in range(count):
                while str(cursor) in existing_numbers:
                    cursor += 1
                number = str(cursor)
                created.append(Table.objects.create(restaurant=restaurant, number=number, zone=zone, capacity=capacity))
                existing_numbers.add(number)
                cursor += 1

        return Response(TableSerializer(created, many=True).data, status=201)

    @action(detail=True, methods=["get"], url_path="orders")
    def open_orders(self, request, pk=None):
        table = self.get_object()
        orders = Order.objects.filter(table=table, is_paid=False).exclude(status=Order.Status.CANCELLED)
        return Response(OrderSerializer(orders, many=True).data)

    @action(detail=True, methods=["post"])
    def settle(self, request, pk=None):
        table = self.get_object()
        payment_method = request.data.get("paymentMethod", Order.PaymentMethod.CASH)
        if payment_method not in Order.PaymentMethod.values:
            return Response({"error": "Noma'lum to'lov usuli"}, status=400)
        # Qatorlarni qulflab, holatni shu tranzaksiya ichida qayta o'qiymiz — shu orqali
        # bir stol bir vaqtda ikki marta (masalan ikki kassir tomonidan) yopilib qolmaydi.
        with transaction.atomic():
            orders = list(
                Order.objects.select_for_update()
                .filter(table=table, restaurant_id=request.user.profile.restaurant_id, is_paid=False)
                .exclude(status=Order.Status.CANCELLED)
            )
            if not orders:
                return Response({"error": "Bu stolda ochiq hisob yo'q"}, status=400)
            blocked = _unpicked_order_error(orders)
            if blocked:
                return blocked
            for order in orders:
                # Bulk .update() avvalgi versiyada paid_amount'ni e'tiborsiz qoldirar edi —
                # endi har bir buyurtma to'liq to'langan deb belgilanadi va qolgan qarzi
                # (agar oldin qisman to'langan bo'lsa) auditga Payment sifatida yoziladi.
                applied = order.total - order.paid_amount
                order.is_paid = True
                order.paid_amount = order.total
                order.payment_method = payment_method
                order.payment_status = "To'landi (kassa)"
                order.save(update_fields=["is_paid", "paid_amount", "payment_method", "payment_status"])
                if applied > 0:
                    Payment.objects.create(order=order, provider=payment_method, status=Payment.Status.PAID, amount=applied)
            table.payment_requested = False
            table.save(update_fields=["payment_requested"])
        return Response({"table": table.id, "settledOrders": len(orders)})

    @action(detail=True, methods=["post"])
    def pay(self, request, pk=None):
        """POST /api/tables/<id>/pay/ {cashAmount, cardAmount} — naqd/karta/aralash, to'liq yoki qisman."""
        table = self.get_object()
        try:
            cash_amount = max(0, int(request.data.get("cashAmount") or 0))
            card_amount = max(0, int(request.data.get("cardAmount") or 0))
        except (TypeError, ValueError):
            return Response({"error": "Summa noto'g'ri"}, status=400)

        amount = cash_amount + card_amount
        if amount <= 0:
            return Response({"error": "To'lov summasini kiriting"}, status=400)
        if cash_amount and card_amount:
            method = Order.PaymentMethod.MIXED
        elif card_amount:
            method = Order.PaymentMethod.CARD
        else:
            method = Order.PaymentMethod.CASH

        # Qatorlarni qulflab, holatni shu tranzaksiya ichida qayta o'qiymiz — parallel
        # so'rovlar bir xil qarzni ikki marta qabul qilib qo'ymasligi uchun.
        with transaction.atomic():
            orders = list(
                Order.objects.select_for_update()
                .filter(table=table, restaurant_id=request.user.profile.restaurant_id, is_paid=False)
                .exclude(status=Order.Status.CANCELLED)
                .order_by("created_at")
            )
            remaining_bill = sum(o.total - o.paid_amount for o in orders)
            if remaining_bill <= 0:
                return Response({"error": "Bu stolda ochiq hisob yo'q"}, status=400)
            blocked = _unpicked_order_error(orders)
            if blocked:
                return blocked
            if amount > remaining_bill:
                return Response(
                    {"error": f"Kiritilgan summa hisobdan ortiqcha. Qarz: {remaining_bill} so'm"}, status=400
                )

            to_apply = amount
            for order in orders:
                if to_apply <= 0:
                    break
                owed = order.total - order.paid_amount
                if owed <= 0:
                    continue
                applied = min(owed, to_apply)
                order.paid_amount += applied
                to_apply -= applied
                if order.paid_amount >= order.total:
                    order.is_paid = True
                    order.payment_method = method
                    order.payment_status = "To'landi (kassa)"
                order.save(update_fields=["paid_amount", "is_paid", "payment_method", "payment_status"])
                # Har bir qabul qilingan to'lov — qisman bo'lsa ham — auditga yaroqli
                # Payment yozuvi sifatida saqlanadi (kassaning o'zi tasdiqlagan naqd/karta).
                Payment.objects.create(order=order, provider=method, status=Payment.Status.PAID, amount=applied)

            settled = remaining_bill - amount <= 0
            if settled:
                table.payment_requested = False
                table.save(update_fields=["payment_requested"])

        return Response({
            "table": table.id,
            "paid": amount,
            "remaining": max(0, remaining_bill - amount),
            "settled": settled,
        })

    @action(detail=True, methods=["post"], url_path="request-payment")
    def request_payment(self, request, pk=None):
        """POST /api/tables/<id>/request-payment/ {requested} — "Hisob so'ralgan" belgisini qo'yish/olib tashlash."""
        table = self.get_object()
        table.payment_requested = bool(request.data.get("requested", True))
        table.save(update_fields=["payment_requested"])
        return Response(TableSerializer(self.get_queryset().get(pk=table.pk)).data)

    @action(detail=True, methods=["post"])
    def transfer(self, request, pk=None):
        """POST /api/tables/<id>/transfer/ {targetTableId} — faol sessiyani bo'sh stolga ko'chirish
        (masalan mehmonlar boshqa stolga o'tganda — yangi sessiya ochilmaydi, mavjud ochiq
        buyurtmalar shunchaki boshqa stolga bog'lanadi)."""
        table = self.get_object()
        try:
            target = Table.objects.get(
                pk=request.data.get("targetTableId"), restaurant_id=request.user.profile.restaurant_id, is_active=True
            )
        except (Table.DoesNotExist, ValueError, TypeError):
            return Response({"error": "Maqsad stol topilmadi"}, status=400)
        if target.id == table.id:
            return Response({"error": "Bir xil stolga ko'chirib bo'lmaydi"}, status=400)

        open_orders = Order.objects.filter(table=table, is_paid=False).exclude(status=Order.Status.CANCELLED)
        if not open_orders.exists():
            return Response({"error": "Bu stolda faol buyurtma yo'q"}, status=400)
        target_busy = Order.objects.filter(table=target, is_paid=False).exclude(status=Order.Status.CANCELLED).exists()
        if target_busy:
            return Response({"error": "Maqsad stol band"}, status=400)

        with transaction.atomic():
            moved = open_orders.update(table=target)
            if table.payment_requested:
                table.payment_requested = False
                table.save(update_fields=["payment_requested"])
                target.payment_requested = True
                target.save(update_fields=["payment_requested"])

        return Response({"from": table.id, "to": target.id, "movedOrders": moved})
