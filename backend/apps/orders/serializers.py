from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import Customer, Product, Restaurant, Table

from .models import Order

SOURCE_LABEL = {"cashier": "Kassa", "waiter": "Afitsant", "qr": "QR mijoz"}

# Hozircha masofa/xarita bo'yicha hisoblash yo'q (qaror: hozircha shart emas) — shuning uchun
# yetkazib berish narxi mijoz so'rovidan emas, shu qattiq belgilangan qiymatdan olinadi.
# Mijoz tarafidan yuborilgan deliveryFee butunlay e'tiborsiz qoldiriladi.
DEFAULT_DELIVERY_FEE = 10000


def recompute_items_and_subtotal(restaurant, raw_items):
    """
    Mijoz/kassa/afitsant yuborgan narx/nomni emas — har bir qatordagi mahsulot
    ID va sonini olib, haqiqiy narxni (shu restoranning faol Product'idan) o'qib
    qayta hisoblaydi. Shu orqali so'rov tanasidagi narxni qo'lda o'zgartirib
    buyurtmani arzonlashtirish imkoniyati yopiladi.
    """

    quantities = {}
    for row in raw_items:
        try:
            product_id = int(row.get("id"))
            quantity = int(row.get("quantity", 1))
        except (TypeError, ValueError):
            raise serializers.ValidationError({"items": "Mahsulot ID yoki soni noto'g'ri"})
        if quantity <= 0:
            raise serializers.ValidationError({"items": "Mahsulot soni musbat bo'lishi kerak"})
        quantities[product_id] = quantities.get(product_id, 0) + quantity

    if not quantities:
        raise serializers.ValidationError({"items": "Savat bo'sh"})

    products = Product.objects.filter(restaurant=restaurant, id__in=quantities.keys(), is_active=True)
    found = {p.id: p for p in products}
    missing = set(quantities.keys()) - set(found.keys())
    if missing:
        raise serializers.ValidationError({"items": f"Mahsulot topilmadi yoki mavjud emas: {sorted(missing)}"})

    items = []
    subtotal = 0
    for product_id, quantity in quantities.items():
        product = found[product_id]
        items.append({"id": product.id, "name": product.name, "price": product.price, "quantity": quantity, "ready": False})
        subtotal += product.price * quantity
    return items, subtotal


class OrderSerializer(serializers.ModelSerializer):
    """Chiqish uchun: frontend (React/JS) kutgan camelCase maydon nomlari."""

    id = serializers.CharField(source="order_id", read_only=True)
    restaurantSlug = serializers.CharField(source="restaurant.slug", read_only=True)
    restaurantName = serializers.CharField(source="restaurant.name", read_only=True)
    orderType = serializers.CharField(source="order_type")
    statusLabel = serializers.CharField(source="get_status_display", read_only=True)
    customerName = serializers.CharField(source="customer_name")
    paymentMethod = serializers.CharField(source="payment_method")
    paymentStatus = serializers.CharField(source="payment_status")
    isPaid = serializers.BooleanField(source="is_paid")
    paidAmount = serializers.IntegerField(source="paid_amount", read_only=True)
    deliveryFee = serializers.IntegerField(source="delivery_fee")
    courierId = serializers.SerializerMethodField()
    courierName = serializers.SerializerMethodField()
    tableId = serializers.IntegerField(source="table_id", read_only=True)
    tableNumber = serializers.SerializerMethodField()
    waiterId = serializers.SerializerMethodField()
    waiterName = serializers.SerializerMethodField()
    preparedByName = serializers.SerializerMethodField()
    pickedUpByName = serializers.SerializerMethodField()
    handedOverByName = serializers.SerializerMethodField()
    source = serializers.SerializerMethodField()
    sourceLabel = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    acceptedAt = serializers.DateTimeField(source="accepted_at", read_only=True)
    pickedUpAt = serializers.DateTimeField(source="picked_up_at", read_only=True)
    onTheWayAt = serializers.DateTimeField(source="on_the_way_at", read_only=True)
    deliveredAt = serializers.DateTimeField(source="delivered_at", read_only=True)
    cancelledAt = serializers.DateTimeField(source="cancelled_at", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "restaurantSlug", "restaurantName", "orderType", "status", "statusLabel",
            "customerName", "phone", "address", "note",
            "paymentMethod", "paymentStatus", "isPaid", "paidAmount",
            "items", "subtotal", "deliveryFee", "discount", "total",
            "courierId", "courierName", "tableId", "tableNumber", "waiterId", "waiterName",
            "preparedByName", "pickedUpByName", "handedOverByName", "source", "sourceLabel",
            "createdAt", "acceptedAt", "pickedUpAt", "onTheWayAt", "deliveredAt", "cancelledAt",
        ]

    def get_courierId(self, obj):
        return obj.courier_id

    def get_courierName(self, obj):
        if not obj.courier_id:
            return None
        profile = getattr(obj.courier, "profile", None)
        return (profile.display_name if profile else None) or obj.courier.username

    def get_tableNumber(self, obj):
        return obj.table.number if obj.table_id else None

    def get_waiterId(self, obj):
        return obj.waiter_id

    def get_waiterName(self, obj):
        if not obj.waiter_id:
            return None
        profile = getattr(obj.waiter, "profile", None)
        return (profile.display_name if profile else None) or obj.waiter.username

    def get_preparedByName(self, obj):
        if not obj.prepared_by_id:
            return None
        profile = getattr(obj.prepared_by, "profile", None)
        return (profile.display_name if profile else None) or obj.prepared_by.username

    def get_pickedUpByName(self, obj):
        if not obj.picked_up_by_id:
            return None
        profile = getattr(obj.picked_up_by, "profile", None)
        return (profile.display_name if profile else None) or obj.picked_up_by.username

    def get_handedOverByName(self, obj):
        if not obj.handed_over_by_id:
            return None
        profile = getattr(obj.handed_over_by, "profile", None)
        return (profile.display_name if profile else None) or obj.handed_over_by.username

    def get_source(self, obj):
        # Afitsant ilovasidan — waiter FK bor. Mijoz ilovasidan (QR/online menyu) — customer FK bor.
        # Hech biri yo'q — kassada kassir/admin to'g'ridan-to'g'ri yaratgan (POS).
        if obj.waiter_id:
            return "waiter"
        if obj.customer_id:
            return "qr"
        return "cashier"

    def get_sourceLabel(self, obj):
        return SOURCE_LABEL[self.get_source(obj)]


class OrderCreateSerializer(serializers.Serializer):
    """Kirish uchun: customerApp checkout jarayonidan kelgan ma'lumotlar."""

    restaurantSlug = serializers.SlugField()
    customerToken = serializers.CharField()

    orderType = serializers.ChoiceField(choices=Order.OrderType.choices, default=Order.OrderType.DELIVERY)
    paymentMethod = serializers.ChoiceField(choices=Order.PaymentMethod.choices, default=Order.PaymentMethod.CASH)
    paymentStatus = serializers.CharField(required=False, allow_blank=True, default="")
    customerName = serializers.CharField(allow_blank=True)
    phone = serializers.CharField(allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True, default="")
    note = serializers.CharField(required=False, allow_blank=True, default="")
    items = serializers.ListField(child=serializers.DictField(), allow_empty=False)
    subtotal = serializers.IntegerField(min_value=0, required=False, default=0)
    # Qiymat qabul qilinadi (eski frontend bilan moslik uchun), lekin pastda validate()'da
    # mijoz yuborgan narxga ishonmay, serverda qayta belgilanadi — aks holda mijoz
    # deliveryFee=0 yuborib, yetkazishni bepul qilib olishi mumkin edi.
    deliveryFee = serializers.IntegerField(min_value=0, required=False, default=0)
    total = serializers.IntegerField(min_value=0, required=False, default=0)

    def validate_customerName(self, value):
        if not value.strip():
            raise serializers.ValidationError("Mijoz ismi kerak")
        return value.strip()

    def validate_phone(self, value):
        if not value.strip():
            raise serializers.ValidationError("Telefon raqam kerak")
        return value.strip()

    def validate_restaurantSlug(self, value):
        try:
            restaurant = Restaurant.objects.get(slug=value, is_active=True)
        except Restaurant.DoesNotExist:
            raise serializers.ValidationError("Restoran topilmadi")
        # Admin "Sozlamalar"dagi "Onlayn buyurtmalar" tugmasini o'chirgan bo'lsa — bu
        # tugma avval hech qayerda tekshirilmagani uchun o'chirilgan holda ham buyurtma
        # qabul qilinaverar edi.
        if restaurant.settings.get("online", True) is False:
            raise serializers.ValidationError(
                "Bu restoran hozir onlayn buyurtmalarni qabul qilmayapti"
            )
        return restaurant

    def validate(self, attrs):
        if attrs.get("orderType") == Order.OrderType.DELIVERY and not attrs.get("address", "").strip():
            raise serializers.ValidationError({"address": "Yetkazish manzili kerak"})

        customer = Customer.objects.filter(
            token=attrs["customerToken"], is_verified=True, token_expires_at__gt=timezone.now()
        ).first()
        if not customer or customer.phone != attrs["phone"].strip():
            raise serializers.ValidationError(
                {"customerToken": "Avval telefon raqamingizni tasdiqlang"}
            )
        attrs["customer"] = customer

        # Narx/summani mijoz tarafidan kelgan qiymatga ishonmay, haqiqiy mahsulot
        # narxlaridan serverda qayta hisoblaymiz (so'rov tanasi qo'lda o'zgartirilsa ham xavfsiz).
        items, subtotal = recompute_items_and_subtotal(attrs["restaurantSlug"], attrs["items"])
        attrs["items"] = items
        attrs["subtotal"] = subtotal
        delivery_fee = DEFAULT_DELIVERY_FEE if attrs.get("orderType") == Order.OrderType.DELIVERY else 0
        attrs["deliveryFee"] = delivery_fee
        attrs["total"] = subtotal + delivery_fee
        return attrs

    def create(self, validated_data):
        payment_method = validated_data["paymentMethod"]
        payment_status = validated_data.get("paymentStatus") or (
            "Naqd pul kutilmoqda" if payment_method == Order.PaymentMethod.CASH else "Demo to'lov muvaffaqiyatli"
        )
        return Order.objects.create(
            restaurant=validated_data["restaurantSlug"],
            customer=validated_data["customer"],
            order_type=validated_data["orderType"],
            payment_method=payment_method,
            payment_status=payment_status,
            # Pul hali olinmagan — naqd bo'lsa topshirilganda, onlayn bo'lsa webhook
            # tasdiqlagandan keyin "to'landi" belgilanadi (Order.advance()ga qarang).
            is_paid=False,
            customer_name=validated_data["customerName"],
            phone=validated_data["phone"],
            address=validated_data.get("address", ""),
            note=validated_data.get("note", ""),
            items=validated_data["items"],
            subtotal=validated_data["subtotal"],
            delivery_fee=validated_data["deliveryFee"],
            total=validated_data["total"],
        )


class PosOrderCreateSerializer(serializers.Serializer):
    """Kirish uchun: kassa (POS) ilovasidan kassir/admin tomonidan to'g'ridan-to'g'ri yaratilgan buyurtma."""

    orderType = serializers.ChoiceField(choices=Order.OrderType.choices, default=Order.OrderType.PICKUP)
    paymentMethod = serializers.ChoiceField(choices=Order.PaymentMethod.choices, default=Order.PaymentMethod.CASH)
    paymentStatus = serializers.CharField(required=False, allow_blank=True, default="")
    customerName = serializers.CharField(required=False, allow_blank=True, default="")
    phone = serializers.CharField(required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")
    table = serializers.PrimaryKeyRelatedField(queryset=Table.objects.all(), required=False, allow_null=True, default=None)
    note = serializers.CharField(required=False, allow_blank=True, default="")
    items = serializers.ListField(child=serializers.DictField(), allow_empty=False)
    subtotal = serializers.IntegerField(min_value=0, required=False, default=0)
    deliveryFee = serializers.IntegerField(min_value=0, required=False, default=0)
    discount = serializers.IntegerField(min_value=0, required=False, default=0)
    total = serializers.IntegerField(min_value=0, required=False, default=0)

    def validate(self, attrs):
        if attrs.get("orderType") == Order.OrderType.DELIVERY and not attrs.get("address", "").strip():
            raise serializers.ValidationError({"address": "Yetkazish manzili kerak"})
        table = attrs.get("table")
        if table and table.restaurant_id != self.context["restaurant"].id:
            raise serializers.ValidationError({"table": "Stol topilmadi"})

        items, subtotal = recompute_items_and_subtotal(self.context["restaurant"], attrs["items"])
        attrs["items"] = items
        attrs["subtotal"] = subtotal
        attrs["deliveryFee"] = DEFAULT_DELIVERY_FEE if attrs.get("orderType") == Order.OrderType.DELIVERY else 0
        # Chegirma subtotal'dan oshib ketmasin (kassir xato bosib, "manfiy summa" yozib
        # qo'ymasligi uchun).
        discount = min(attrs.get("discount", 0), subtotal)
        attrs["discount"] = discount
        attrs["total"] = subtotal + attrs["deliveryFee"] - discount
        return attrs

    def create(self, validated_data):
        payment_method = validated_data["paymentMethod"]
        table = validated_data.get("table")
        # Stolga (Restoranda) yozilgan buyurtma darhol to'langan hisoblanmaydi — stol band
        # bo'lib qoladi, mehmon ketayotganda kassir hisobni alohida yopadi (Table.pay/settle).
        # Boshqa turlar (yetkazib berish/olib ketish) kassada darhol to'lanadi.
        is_paid = table is None
        payment_status = validated_data.get("paymentStatus") or (
            "To'landi (kassa)" if is_paid else "Stol hisobida — kutilmoqda"
        )
        customer_name = validated_data.get("customerName", "").strip() or (f"Stol {table.number}" if table else "Mehmon")
        return Order.objects.create(
            restaurant=self.context["restaurant"],
            customer=None,
            table=table,
            order_type=validated_data["orderType"],
            payment_method=payment_method,
            payment_status=payment_status,
            is_paid=is_paid,
            customer_name=customer_name,
            phone=validated_data.get("phone", ""),
            address=validated_data.get("address", ""),
            note=validated_data.get("note", ""),
            items=validated_data["items"],
            subtotal=validated_data["subtotal"],
            delivery_fee=validated_data["deliveryFee"],
            discount=validated_data["discount"],
            total=validated_data["total"],
        )


class WaiterOrderCreateSerializer(serializers.Serializer):
    """Kirish uchun: afitsant ilovasidan stolga ochilgan (hali kassada yopilmagan) buyurtma."""

    table = serializers.PrimaryKeyRelatedField(queryset=Table.objects.all())
    note = serializers.CharField(required=False, allow_blank=True, default="")
    items = serializers.ListField(child=serializers.DictField(), allow_empty=False)
    subtotal = serializers.IntegerField(min_value=0, required=False, default=0)
    total = serializers.IntegerField(min_value=0, required=False, default=0)
    # Afitsant ilovasi har "yuborish" bosilganda bitta marta generatsiya qiladigan token — tarmoq
    # tormozlab, tugma qayta bosilsa ham bitta buyurtma yaratiladi (quyidagi create() ga qarang).
    clientToken = serializers.CharField(required=False, allow_blank=True, default="", max_length=64)

    def validate_table(self, value):
        if value.restaurant_id != self.context["restaurant"].id or not value.is_active:
            raise serializers.ValidationError("Stol topilmadi")
        return value

    def validate(self, attrs):
        items, subtotal = recompute_items_and_subtotal(self.context["restaurant"], attrs["items"])
        attrs["items"] = items
        attrs["subtotal"] = subtotal
        attrs["total"] = subtotal
        return attrs

    def create(self, validated_data):
        table = validated_data["table"]
        token = validated_data.get("clientToken", "").strip()

        if token:
            existing = Order.objects.filter(client_token=token).first()
            if existing:
                existing.is_duplicate_submission = True
                return existing

        try:
            with transaction.atomic():
                order = Order.objects.create(
                    restaurant=self.context["restaurant"],
                    customer=None,
                    table=table,
                    waiter=self.context["waiter"],
                    order_type=Order.OrderType.DINE_IN,
                    payment_method=Order.PaymentMethod.CASH,
                    payment_status="Stol hisobida — kutilmoqda",
                    is_paid=False,
                    customer_name=f"Stol {table.number}",
                    phone="",
                    address="",
                    note=validated_data.get("note", ""),
                    items=validated_data["items"],
                    subtotal=validated_data["subtotal"],
                    delivery_fee=0,
                    total=validated_data["total"],
                    client_token=token,
                )
        except IntegrityError:
            # Parallel so'rov bir zumda bir xil token bilan allaqachon yaratib ulgurdi.
            order = Order.objects.get(client_token=token)
            order.is_duplicate_submission = True
            return order

        order.is_duplicate_submission = False
        return order
