from django.contrib.auth.models import User
from django.db.models import Sum
from django.utils.text import slugify
from rest_framework import serializers

from .models import Banner, Customer, MenuCategory, Product, Profile, Restaurant, StaffInvite, Table


class MenuCategorySerializer(serializers.ModelSerializer):
    sortOrder = serializers.IntegerField(source="sort_order", required=False, default=0)

    class Meta:
        model = MenuCategory
        fields = ["id", "name", "sortOrder"]


class BannerSerializer(serializers.ModelSerializer):
    imageUrl = serializers.URLField(source="image_url", required=False, allow_blank=True)

    class Meta:
        model = Banner
        fields = ["id", "title", "subtitle", "badge", "imageUrl", "is_active", "sort_order"]


class ProductSerializer(serializers.ModelSerializer):
    oldPrice = serializers.IntegerField(source="old_price", required=False, allow_null=True)
    imageUrl = serializers.URLField(source="image_url", required=False, allow_blank=True)
    category = serializers.SerializerMethodField()
    categoryId = serializers.PrimaryKeyRelatedField(source="category", queryset=MenuCategory.objects.all(), required=False, allow_null=True)
    time = serializers.CharField(source="time_estimate", required=False, allow_blank=True)

    def get_category(self, obj):
        return obj.category.name if obj.category else ""

    def validate_categoryId(self, value):
        # Bo'lim ID'si so'rov tanasida erkin raqam — restoranga tegishliligini tekshirmasak,
        # admin o'z taomini boshqa restoranning bo'limiga bog'lab qo'yishi mumkin edi.
        restaurant = self.context.get("restaurant") or getattr(self.instance, "restaurant", None)
        if value and restaurant and value.restaurant_id != restaurant.id:
            raise serializers.ValidationError("Bo'lim topilmadi")
        return value

    class Meta:
        model = Product
        fields = [
            "id", "name", "price", "oldPrice", "weight", "time", "rating",
            "popular", "description", "imageUrl", "category", "categoryId", "is_active",
        ]


class RestaurantPublicSerializer(serializers.ModelSerializer):
    logoUrl = serializers.URLField(source="logo_url")
    accentColor = serializers.CharField(source="accent_color")

    class Meta:
        model = Restaurant
        fields = ["id", "name", "slug", "logoUrl", "accentColor", "address", "phone"]


class RestaurantDetailSerializer(RestaurantPublicSerializer):
    banners = serializers.SerializerMethodField()
    menu = serializers.SerializerMethodField()

    class Meta(RestaurantPublicSerializer.Meta):
        fields = RestaurantPublicSerializer.Meta.fields + ["banners", "menu"]

    def get_banners(self, obj):
        return BannerSerializer(obj.banners.filter(is_active=True), many=True).data

    def get_menu(self, obj):
        products = obj.products.filter(is_active=True).select_related("category")
        return ProductSerializer(products, many=True).data


class RestaurantSettingsSerializer(serializers.ModelSerializer):
    """GET/PATCH /api/accounts/restaurant/ — restoran admini o'z profili va
    tizim tugmachalarini (bildirishnoma, demo rejim va h.k.) shu yerdan tahrirlaydi."""

    class Meta:
        model = Restaurant
        fields = ["id", "name", "slug", "address", "phone", "settings"]
        read_only_fields = ["id", "name", "slug"]

    def validate_settings(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Sozlamalar obyekt (kalit-qiymat) bo'lishi kerak")
        return value


class StaffLoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class StaffUserSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source="profile.role")
    displayName = serializers.CharField(source="profile.display_name")
    restaurant = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "role", "displayName", "restaurant"]

    def get_restaurant(self, obj):
        r = obj.profile.restaurant
        return {"id": r.id, "name": r.name, "slug": r.slug, "accentColor": r.accent_color} if r else None


class CourierSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    displayName = serializers.CharField(source="display_name")
    isActive = serializers.BooleanField(source="is_active")
    isApproved = serializers.BooleanField(source="is_approved", read_only=True)

    class Meta:
        model = Profile
        fields = ["id", "username", "displayName", "phone", "isActive", "isApproved"]


class CourierCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        restaurant = self.context["restaurant"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=Profile.Role.COURIER,
            restaurant=restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
        )
        return profile


class CashierSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    displayName = serializers.CharField(source="display_name")
    isActive = serializers.BooleanField(source="is_active")

    class Meta:
        model = Profile
        fields = ["id", "username", "displayName", "phone", "isActive"]


class CashierCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        restaurant = self.context["restaurant"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=Profile.Role.CASHIER,
            restaurant=restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
        )
        return profile


class KitchenStaffSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    displayName = serializers.CharField(source="display_name")
    isActive = serializers.BooleanField(source="is_active")

    class Meta:
        model = Profile
        fields = ["id", "username", "displayName", "phone", "isActive"]


class KitchenStaffCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        restaurant = self.context["restaurant"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=Profile.Role.KITCHEN,
            restaurant=restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
        )
        return profile


class WaiterSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    displayName = serializers.CharField(source="display_name")
    isActive = serializers.BooleanField(source="is_active")
    isApproved = serializers.BooleanField(source="is_approved", read_only=True)

    class Meta:
        model = Profile
        fields = ["id", "username", "displayName", "phone", "isActive", "isApproved"]


class WaiterCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        restaurant = self.context["restaurant"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=Profile.Role.WAITER,
            restaurant=restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
        )
        return profile


class WarehouseKeeperSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    displayName = serializers.CharField(source="display_name")
    isActive = serializers.BooleanField(source="is_active")
    isApproved = serializers.BooleanField(source="is_approved", read_only=True)

    class Meta:
        model = Profile
        fields = ["id", "username", "displayName", "phone", "isActive", "isApproved"]


class WarehouseKeeperCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        restaurant = self.context["restaurant"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=Profile.Role.WAREHOUSE_KEEPER,
            restaurant=restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
        )
        return profile


class StaffInviteSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffInvite
        fields = ["role", "token", "is_revoked"]


class PublicInviteSerializer(serializers.ModelSerializer):
    """Ro'yxatdan o'tish sahifasida — qaysi restoran, qaysi rolga taklif qilinayotganini ko'rsatish."""

    restaurantName = serializers.CharField(source="restaurant.name", read_only=True)
    roleLabel = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = StaffInvite
        fields = ["role", "roleLabel", "restaurantName"]


class InviteRegisterSerializer(serializers.Serializer):
    """Afitsant/kuryer/omborchi QR/link orqali o'zi to'ldiradigan ro'yxatdan o'tish formasi."""

    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, trim_whitespace=False)
    displayName = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def create(self, validated_data):
        invite = self.context["invite"]
        user = User.objects.create_user(username=validated_data["username"], password=validated_data["password"])
        profile = Profile.objects.create(
            user=user,
            role=invite.role,
            restaurant=invite.restaurant,
            display_name=validated_data["displayName"],
            phone=validated_data.get("phone", ""),
            is_active=False,
            is_approved=False,
        )
        return profile


class TableSerializer(serializers.ModelSerializer):
    openCount = serializers.IntegerField(source="open_count", read_only=True, default=0)
    openTotal = serializers.IntegerField(source="open_total", read_only=True, default=0)
    openPaid = serializers.IntegerField(source="open_paid", read_only=True, default=0)
    paymentRequested = serializers.BooleanField(source="payment_requested", read_only=True)
    assignedToMe = serializers.BooleanField(source="assigned_to_me", read_only=True, default=False)
    hasReady = serializers.BooleanField(source="has_ready", read_only=True, default=False)
    status = serializers.SerializerMethodField()

    class Meta:
        model = Table
        fields = [
            "id", "number", "zone", "capacity", "status",
            "openCount", "openTotal", "openPaid", "paymentRequested", "assignedToMe", "hasReady", "is_active",
        ]

    def get_status(self, obj):
        if not getattr(obj, "open_count", 0):
            return "free"
        return "payment_requested" if obj.payment_requested else "occupied"


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ["phone", "name", "is_verified", "token"]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Platforma (super-admin) — restoranlarni ro'yxatdan o'tkazish/boshqarish
# ---------------------------------------------------------------------------

class PlatformLoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class PlatformRestaurantSerializer(serializers.ModelSerializer):
    """GET /api/platform/restaurants/ — ro'yxat/detal, statistika bilan."""

    logoUrl = serializers.URLField(source="logo_url")
    accentColor = serializers.CharField(source="accent_color")
    isActive = serializers.BooleanField(source="is_active")
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    productsCount = serializers.SerializerMethodField()
    staffCount = serializers.SerializerMethodField()
    ordersCount = serializers.SerializerMethodField()
    revenueTotal = serializers.SerializerMethodField()

    class Meta:
        model = Restaurant
        fields = [
            "id", "name", "slug", "logoUrl", "accentColor", "address", "phone", "isActive", "createdAt",
            "productsCount", "staffCount", "ordersCount", "revenueTotal",
        ]

    def get_productsCount(self, obj):
        return obj.products.filter(is_active=True).count()

    def get_staffCount(self, obj):
        return obj.staff.filter(is_active=True).count()

    def get_ordersCount(self, obj):
        return obj.orders.count()

    def get_revenueTotal(self, obj):
        # To'langan, LEKIN keyinchalik bekor qilingan buyurtma daromadga kirmasligi kerak —
        # "cancelled" literal satr ishlatiladi (apps.orders.models.Order.Status.CANCELLED bilan
        # bir xil qiymat), accounts app orders'ga bog'lanib qolmasligi uchun.
        return (
            obj.orders.filter(is_paid=True)
            .exclude(status="cancelled")
            .aggregate(total=Sum("total"))["total"]
            or 0
        )


class PlatformRestaurantUpdateSerializer(serializers.ModelSerializer):
    """PATCH /api/platform/restaurants/<id>/ — asosiy ma'lumotlar va faollik holati."""

    logoUrl = serializers.URLField(source="logo_url", required=False, allow_blank=True)
    accentColor = serializers.CharField(source="accent_color", required=False)
    isActive = serializers.BooleanField(source="is_active", required=False)

    class Meta:
        model = Restaurant
        fields = ["name", "address", "phone", "logoUrl", "accentColor", "isActive"]
        extra_kwargs = {
            "name": {"required": False},
            "address": {"required": False},
            "phone": {"required": False},
        }


class PlatformRestaurantCreateSerializer(serializers.Serializer):
    """POST /api/platform/restaurants/ — yangi restoran + uning birinchi admin hisobini bitta so'rovda yaratadi."""

    name = serializers.CharField(max_length=120)
    slug = serializers.SlugField(required=False, allow_blank=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    accentColor = serializers.CharField(max_length=7, required=False, default="#d85b36")
    logoUrl = serializers.URLField(required=False, allow_blank=True, default="")

    adminUsername = serializers.CharField(max_length=150)
    adminPassword = serializers.CharField(min_length=8, trim_whitespace=False)
    adminDisplayName = serializers.CharField(max_length=120)
    adminPhone = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")

    def validate_adminUsername(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Bu login band")
        return value

    def validate_slug(self, value):
        if value and Restaurant.objects.filter(slug=value).exists():
            raise serializers.ValidationError("Bu slug band — boshqasini tanlang")
        return value

    def _unique_slug(self, name):
        base = slugify(name) or "restoran"
        slug = base
        i = 2
        while Restaurant.objects.filter(slug=slug).exists():
            slug = f"{base}-{i}"
            i += 1
        return slug

    def create(self, validated_data):
        slug = validated_data.get("slug") or self._unique_slug(validated_data["name"])
        restaurant = Restaurant.objects.create(
            name=validated_data["name"],
            slug=slug,
            address=validated_data.get("address", ""),
            phone=validated_data.get("phone", ""),
            accent_color=validated_data.get("accentColor") or "#d85b36",
            logo_url=validated_data.get("logoUrl", ""),
            is_active=True,
        )
        admin_user = User.objects.create_user(
            username=validated_data["adminUsername"], password=validated_data["adminPassword"]
        )
        Profile.objects.create(
            user=admin_user,
            role=Profile.Role.RESTAURANT_ADMIN,
            restaurant=restaurant,
            display_name=validated_data["adminDisplayName"],
            phone=validated_data.get("adminPhone", ""),
        )
        restaurant._admin_username = validated_data["adminUsername"]
        return restaurant
