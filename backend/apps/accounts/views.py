import base64
import json
import re
import time
import uuid
from datetime import timedelta

import requests
from django.conf import settings
from django.contrib.auth import authenticate
from django.core.files.storage import default_storage
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from . import sms
from .models import Banner, Customer, MenuCategory, OtpCode, Product, Restaurant, StaffInvite, default_customer_token_expiry
from .permissions import IsPlatformOwner, IsRestaurantAdmin, IsStaff
from .throttles import OtpRequestThrottle, OtpVerifyThrottle, StaffLoginThrottle
from .serializers import (
    BannerSerializer,
    CashierCreateSerializer,
    CashierSerializer,
    CourierCreateSerializer,
    CourierSerializer,
    InviteRegisterSerializer,
    KitchenStaffCreateSerializer,
    KitchenStaffSerializer,
    MenuCategorySerializer,
    PlatformLoginSerializer,
    PlatformRestaurantCreateSerializer,
    PlatformRestaurantSerializer,
    PlatformRestaurantUpdateSerializer,
    ProductSerializer,
    PublicInviteSerializer,
    RestaurantDetailSerializer,
    RestaurantPublicSerializer,
    RestaurantSettingsSerializer,
    StaffInviteSerializer,
    StaffLoginSerializer,
    StaffUserSerializer,
    WaiterCreateSerializer,
    WaiterSerializer,
    WarehouseKeeperCreateSerializer,
    WarehouseKeeperSerializer,
)


class RestaurantListView(generics.ListAPIView):
    """GET /api/public/restaurants/ — faol restoranlar ro'yxati (mijoz tanlash sahifasi uchun)."""

    queryset = Restaurant.objects.filter(is_active=True)
    serializer_class = RestaurantPublicSerializer
    permission_classes = [AllowAny]


class RestaurantDetailView(generics.RetrieveAPIView):
    """GET /api/public/restaurants/<slug>/ — restoranning to'liq vitrinasi: menyu + bannerlar."""

    queryset = Restaurant.objects.filter(is_active=True)
    serializer_class = RestaurantDetailSerializer
    lookup_field = "slug"
    permission_classes = [AllowAny]


class StaffLoginView(APIView):
    """POST /api/auth/staff/login/ {username, password} — restoran admini yoki kuryer uchun."""

    permission_classes = [AllowAny]
    throttle_classes = [StaffLoginThrottle]

    def post(self, request):
        serializer = StaffLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(username=serializer.validated_data["username"], password=serializer.validated_data["password"])
        if user is None or not hasattr(user, "profile") or not user.profile.is_active:
            return Response({"error": "Login yoki parol noto'g'ri"}, status=401)
        if user.profile.restaurant_id and not user.profile.restaurant.is_active:
            return Response({"error": "Restoran vaqtincha to'xtatilgan"}, status=403)
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": StaffUserSerializer(user).data,
        })


class MeView(APIView):
    """GET /api/auth/me/ — joriy xodimning ma'lumotlari (sahifa yangilanganda qayta tiklash uchun)."""

    def get(self, request):
        if not hasattr(request.user, "profile"):
            return Response({"error": "Profil topilmadi"}, status=404)
        return Response(StaffUserSerializer(request.user).data)


class RestaurantSettingsView(APIView):
    """
    GET   /api/accounts/restaurant/  — restoran admini o'z restoranining profili (telefon,
                                        manzil) va tizim tugmachalarini (settings) ko'radi
    PATCH /api/accounts/restaurant/  {phone?, address?, settings?} — shularni yangilaydi
    """

    permission_classes = [IsRestaurantAdmin]

    def get(self, request):
        return Response(RestaurantSettingsSerializer(request.user.profile.restaurant).data)

    def patch(self, request):
        restaurant = request.user.profile.restaurant
        serializer = RestaurantSettingsSerializer(restaurant, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


def _apply_password_reset(request, profile):
    """PATCH so'rovida `password` kelsa, shu xodimning loginiga yangi parol qo'yadi
    (admin — xodim o'z parolini unutgan yoki parolni almashtirish kerak bo'lgan holatlar
    uchun). Noto'g'ri bo'lsa xatolik Response'ini, aks holda None qaytaradi."""
    if "password" not in request.data:
        return None
    password = request.data["password"]
    if not isinstance(password, str) or len(password) < 8:
        return Response({"error": "Parol kamida 8 ta belgidan iborat bo'lishi kerak"}, status=400)
    profile.user.set_password(password)
    profile.user.save(update_fields=["password"])
    return None


class CourierListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/couriers/  — o'z restoranining kuryerlari
    POST /api/accounts/couriers/  {username, password, displayName, phone} — yangi kuryer yaratish
    """

    permission_classes = [IsRestaurantAdmin]

    def get_queryset(self):
        return self.request.user.profile.restaurant.staff.filter(role="courier")

    def get_serializer_class(self):
        return CourierCreateSerializer if self.request.method == "POST" else CourierSerializer

    def create(self, request, *args, **kwargs):
        serializer = CourierCreateSerializer(data=request.data, context={"restaurant": request.user.profile.restaurant})
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(CourierSerializer(profile).data, status=201)


class CourierDetailView(APIView):
    """PATCH /api/accounts/couriers/<id>/ {isActive} — kuryerni faollashtirish/o'chirish
    (shu bilan birga, o'zi ro'yxatdan o'tgan kuryer uchun tasdiqlash amali ham bo'ladi)."""

    permission_classes = [IsRestaurantAdmin]

    def patch(self, request, pk):
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="courier", user_id=pk)
        error = _apply_password_reset(request, profile)
        if error:
            return error
        if "isActive" in request.data:
            profile.is_active = bool(request.data["isActive"])
            if profile.is_active:
                profile.is_approved = True
            profile.save(update_fields=["is_active", "is_approved"])
        return Response(CourierSerializer(profile).data)

    def delete(self, request, pk):
        """O'zi ro'yxatdan o'tgan, lekin rad etilgan kuryer arizasini butunlay o'chirish."""
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="courier", user_id=pk)
        profile.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CashierListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/cashiers/  — o'z restoranining kassirlari
    POST /api/accounts/cashiers/  {username, password, displayName, phone} — yangi kassir yaratish
    """

    permission_classes = [IsRestaurantAdmin]

    def get_queryset(self):
        return self.request.user.profile.restaurant.staff.filter(role="cashier")

    def get_serializer_class(self):
        return CashierCreateSerializer if self.request.method == "POST" else CashierSerializer

    def create(self, request, *args, **kwargs):
        serializer = CashierCreateSerializer(data=request.data, context={"restaurant": request.user.profile.restaurant})
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(CashierSerializer(profile).data, status=201)


class CashierDetailView(APIView):
    """PATCH /api/accounts/cashiers/<id>/ {isActive} — kassirni faollashtirish/o'chirish."""

    permission_classes = [IsRestaurantAdmin]

    def patch(self, request, pk):
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="cashier", user_id=pk)
        error = _apply_password_reset(request, profile)
        if error:
            return error
        if "isActive" in request.data:
            profile.is_active = bool(request.data["isActive"])
            profile.save(update_fields=["is_active"])
        return Response(CashierSerializer(profile).data)


class KitchenStaffListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/kitchen-staff/  — o'z restoranining oshxona xodimlari
    POST /api/accounts/kitchen-staff/  {username, password, displayName, phone} — yangi oshxona xodimi yaratish
    """

    permission_classes = [IsRestaurantAdmin]

    def get_queryset(self):
        return self.request.user.profile.restaurant.staff.filter(role="kitchen")

    def get_serializer_class(self):
        return KitchenStaffCreateSerializer if self.request.method == "POST" else KitchenStaffSerializer

    def create(self, request, *args, **kwargs):
        serializer = KitchenStaffCreateSerializer(data=request.data, context={"restaurant": request.user.profile.restaurant})
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(KitchenStaffSerializer(profile).data, status=201)


class KitchenStaffDetailView(APIView):
    """PATCH /api/accounts/kitchen-staff/<id>/ {isActive} — oshxona xodimini faollashtirish/o'chirish."""

    permission_classes = [IsRestaurantAdmin]

    def patch(self, request, pk):
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="kitchen", user_id=pk)
        error = _apply_password_reset(request, profile)
        if error:
            return error
        if "isActive" in request.data:
            profile.is_active = bool(request.data["isActive"])
            profile.save(update_fields=["is_active"])
        return Response(KitchenStaffSerializer(profile).data)


class WaiterListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/waiters/  — o'z restoranining afitsantlari
    POST /api/accounts/waiters/  {username, password, displayName, phone} — yangi afitsant yaratish
    """

    permission_classes = [IsRestaurantAdmin]

    def get_queryset(self):
        return self.request.user.profile.restaurant.staff.filter(role="waiter")

    def get_serializer_class(self):
        return WaiterCreateSerializer if self.request.method == "POST" else WaiterSerializer

    def create(self, request, *args, **kwargs):
        serializer = WaiterCreateSerializer(data=request.data, context={"restaurant": request.user.profile.restaurant})
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(WaiterSerializer(profile).data, status=201)


class WaiterDetailView(APIView):
    """PATCH /api/accounts/waiters/<id>/ {isActive} — afitsantni faollashtirish/o'chirish
    (shu bilan birga, o'zi ro'yxatdan o'tgan afitsant uchun tasdiqlash amali ham bo'ladi)."""

    permission_classes = [IsRestaurantAdmin]

    def patch(self, request, pk):
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="waiter", user_id=pk)
        error = _apply_password_reset(request, profile)
        if error:
            return error
        if "isActive" in request.data:
            profile.is_active = bool(request.data["isActive"])
            if profile.is_active:
                profile.is_approved = True
            profile.save(update_fields=["is_active", "is_approved"])
        return Response(WaiterSerializer(profile).data)

    def delete(self, request, pk):
        """O'zi ro'yxatdan o'tgan, lekin rad etilgan afitsant arizasini butunlay o'chirish."""
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="waiter", user_id=pk)
        profile.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WarehouseKeeperListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/warehouse-keepers/  — o'z restoranining omborchilari
    POST /api/accounts/warehouse-keepers/  {username, password, displayName, phone} — yangi omborchi
    """

    permission_classes = [IsRestaurantAdmin]

    def get_queryset(self):
        return self.request.user.profile.restaurant.staff.filter(role="warehouse_keeper")

    def get_serializer_class(self):
        return WarehouseKeeperCreateSerializer if self.request.method == "POST" else WarehouseKeeperSerializer

    def create(self, request, *args, **kwargs):
        serializer = WarehouseKeeperCreateSerializer(
            data=request.data, context={"restaurant": request.user.profile.restaurant}
        )
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(WarehouseKeeperSerializer(profile).data, status=201)


class WarehouseKeeperDetailView(APIView):
    """PATCH /api/accounts/warehouse-keepers/<id>/ {isActive} — omborchini faollashtirish/o'chirish."""

    permission_classes = [IsRestaurantAdmin]

    def patch(self, request, pk):
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="warehouse_keeper", user_id=pk)
        error = _apply_password_reset(request, profile)
        if error:
            return error
        if "isActive" in request.data:
            profile.is_active = bool(request.data["isActive"])
            if profile.is_active:
                profile.is_approved = True
            profile.save(update_fields=["is_active", "is_approved"])
        return Response(WarehouseKeeperSerializer(profile).data)

    def delete(self, request, pk):
        """O'zi ro'yxatdan o'tgan, lekin rad etilgan omborchi arizasini butunlay o'chirish."""
        profile = get_object_or_404(request.user.profile.restaurant.staff, role="warehouse_keeper", user_id=pk)
        profile.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StaffInviteView(APIView):
    """
    GET    /api/accounts/invites/<role>/         — joriy taklif havolasi (yo'q bo'lsa yaratiladi)
    POST   /api/accounts/invites/<role>/rotate/   — eski havolani bekor qilib, yangisini chiqarish
    POST   /api/accounts/invites/<role>/revoke/   — havolani butunlay o'chirib qo'yish
    """

    permission_classes = [IsRestaurantAdmin]

    def _get_invite(self, request, role):
        if role not in StaffInvite.Role.values:
            return None
        invite, _ = StaffInvite.objects.get_or_create(restaurant=request.user.profile.restaurant, role=role)
        return invite

    def get(self, request, role):
        invite = self._get_invite(request, role)
        if invite is None:
            return Response({"error": "Noma'lum rol"}, status=status.HTTP_400_BAD_REQUEST)
        return Response(StaffInviteSerializer(invite).data)


class StaffInviteRotateView(APIView):
    permission_classes = [IsRestaurantAdmin]

    def post(self, request, role):
        if role not in StaffInvite.Role.values:
            return Response({"error": "Noma'lum rol"}, status=status.HTTP_400_BAD_REQUEST)
        invite, _ = StaffInvite.objects.get_or_create(restaurant=request.user.profile.restaurant, role=role)
        invite.token = ""
        invite.is_revoked = False
        invite.save()
        return Response(StaffInviteSerializer(invite).data)


class StaffInviteRevokeView(APIView):
    permission_classes = [IsRestaurantAdmin]

    def post(self, request, role):
        invite = get_object_or_404(StaffInvite, restaurant=request.user.profile.restaurant, role=role)
        invite.is_revoked = True
        invite.save(update_fields=["is_revoked"])
        return Response(StaffInviteSerializer(invite).data)


class PublicInviteDetailView(APIView):
    """GET /api/public/invites/<token>/ — ro'yxatdan o'tish sahifasi ochilganda: qaysi
    restoran, qaysi rolga taklif qilinayotganini ko'rsatish uchun."""

    permission_classes = [AllowAny]

    def get(self, request, token):
        invite = StaffInvite.objects.filter(token=token, is_revoked=False).select_related("restaurant").first()
        if not invite or not invite.restaurant.is_active:
            return Response({"error": "Havola yaroqsiz yoki eskirgan"}, status=status.HTTP_404_NOT_FOUND)
        return Response(PublicInviteSerializer(invite).data)


class PublicInviteRegisterView(APIView):
    """POST /api/public/invites/<token>/register/ {username, password, displayName, phone}

    Yangi xodim profilini yaratadi, lekin is_active=False, is_approved=False bilan — admin
    "Afitsantlar"/"Kuryerlar"/"Omborchilar" sahifasida tasdiqlamaguncha tizimga kira olmaydi.
    """

    permission_classes = [AllowAny]

    def post(self, request, token):
        invite = StaffInvite.objects.filter(token=token, is_revoked=False).select_related("restaurant").first()
        if not invite or not invite.restaurant.is_active:
            return Response({"error": "Havola yaroqsiz yoki eskirgan"}, status=status.HTTP_404_NOT_FOUND)
        serializer = InviteRegisterSerializer(data=request.data, context={"invite": invite})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"message": "Arizangiz yuborildi. Restoran administratori tasdiqlagandan so'ng tizimga kira olasiz."},
            status=status.HTTP_201_CREATED,
        )


class ProductListCreateView(generics.ListCreateAPIView):
    """
    Restoran menyusi — kassir/kuryer/admin o'qiy oladi (POS/katalog uchun), faqat admin yoza oladi.
    GET standart holatda faqat faol (sotuvga chiqarilgan) mahsulotlarni qaytaradi — POS katalogi
    uchun. Admin panel "tugagan" mahsulotlarni ham boshqarishi (qayta faollashtirishi) kerak
    bo'lgani uchun ?all=1 bersa, nofaollarni ham ko'radi.
    """

    serializer_class = ProductSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsRestaurantAdmin()]
        return [IsStaff()]

    def get_queryset(self):
        qs = Product.objects.filter(restaurant=self.request.user.profile.restaurant).select_related("category")
        if self.request.method == "GET" and self.request.query_params.get("all") != "1":
            qs = qs.filter(is_active=True)
        return qs

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "restaurant": self.request.user.profile.restaurant}

    def perform_create(self, serializer):
        serializer.save(restaurant=self.request.user.profile.restaurant)


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsRestaurantAdmin]
    serializer_class = ProductSerializer

    def get_queryset(self):
        return Product.objects.filter(restaurant=self.request.user.profile.restaurant)


class ProductBulkCreateView(APIView):
    """
    POST /api/accounts/products/bulk/
    Ko'p taomni bir so'rovda qo'shadi — Excel import yoki AI rasm tahlilidan keyin
    admin ko'rib chiqib tasdiqlagan ro'yxat shu yerga yuboriladi.
    Body: {"items": [{name, price, oldPrice?, weight?, time?, description?, imageUrl?,
                       categoryId? yoki category (nom — mavjud bo'lmasa yangi bo'lim
                       sifatida yaratiladi)}, ...]}
    """

    permission_classes = [IsRestaurantAdmin]

    def post(self, request):
        items = request.data.get("items")
        if not isinstance(items, list) or not items:
            return Response({"error": "items ro'yxati bo'sh"}, status=status.HTTP_400_BAD_REQUEST)
        if len(items) > 300:
            return Response({"error": "Bir martada 300 tadan ortiq taom qo'shib bo'lmaydi"}, status=status.HTTP_400_BAD_REQUEST)

        restaurant = request.user.profile.restaurant
        category_cache = {c.name.strip().lower(): c for c in MenuCategory.objects.filter(restaurant=restaurant)}

        created = []
        skipped = []
        with transaction.atomic():
            for idx, raw in enumerate(items):
                if not isinstance(raw, dict):
                    skipped.append({"index": idx, "error": "Noto'g'ri format"})
                    continue
                name = str(raw.get("name", "")).strip()
                try:
                    price = int(raw.get("price"))
                except (TypeError, ValueError):
                    price = 0
                if not name or price <= 0:
                    skipped.append({"index": idx, "name": name, "error": "Nomi yoki narxi noto'g'ri"})
                    continue

                category = None
                category_id = raw.get("categoryId")
                category_name = str(raw.get("category") or "").strip()
                if category_id:
                    category = MenuCategory.objects.filter(restaurant=restaurant, pk=category_id).first()
                elif category_name:
                    key = category_name.lower()
                    category = category_cache.get(key)
                    if not category:
                        category = MenuCategory.objects.create(restaurant=restaurant, name=category_name)
                        category_cache[key] = category

                old_price = raw.get("oldPrice")
                try:
                    old_price = int(old_price) if old_price not in (None, "") else None
                except (TypeError, ValueError):
                    old_price = None

                product = Product.objects.create(
                    restaurant=restaurant,
                    category=category,
                    name=name,
                    price=price,
                    old_price=old_price,
                    weight=str(raw.get("weight") or "")[:40],
                    time_estimate=str(raw.get("time") or "")[:40],
                    description=str(raw.get("description") or ""),
                    image_url=str(raw.get("imageUrl") or ""),
                )
                created.append(product)

        serialized = ProductSerializer(created, many=True).data
        return Response(
            {"created": serialized, "createdCount": len(created), "skipped": skipped},
            status=status.HTTP_201_CREATED,
        )


ALLOWED_UPLOAD_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


class MediaUploadView(APIView):
    """
    POST /api/accounts/upload/  (multipart, maydon nomi "file")
    Menyu/banner/restoran rasmini yuklaydi, natijada olingan URL'ni `imageUrl`/`logoUrl`
    maydoniga qo'yish uchun qaytaradi. Faqat shu restoran admini o'z rasmini yukaladi.
    """

    permission_classes = [IsRestaurantAdmin]
    parser_classes = [MultiPartParser]

    def post(self, request):
        upload = request.FILES.get("file")
        if not upload:
            return Response({"error": "Fayl topilmadi"}, status=status.HTTP_400_BAD_REQUEST)

        ext = ALLOWED_UPLOAD_TYPES.get(upload.content_type)
        if not ext:
            return Response({"error": "Faqat JPEG, PNG yoki WEBP rasm qabul qilinadi"}, status=status.HTTP_400_BAD_REQUEST)

        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if upload.size > max_bytes:
            return Response({"error": f"Fayl hajmi {settings.MAX_UPLOAD_SIZE_MB}MB dan oshmasligi kerak"}, status=status.HTTP_400_BAD_REQUEST)

        restaurant_id = request.user.profile.restaurant_id
        relative_path = f"uploads/{restaurant_id}/{uuid.uuid4().hex}.{ext}"
        saved_path = default_storage.save(relative_path, upload)
        url = request.build_absolute_uri(settings.MEDIA_URL + saved_path)
        return Response({"url": url}, status=status.HTTP_201_CREATED)


MENU_IMAGE_PROMPT = (
    "Bu restoran menyusining surati yoki skrinshoti. Rasmdagi har bir taom uchun "
    "nomini va narxini ajrat. Faqat quyidagi ko'rinishdagi JSON massivni qaytar, "
    "boshqa hech qanday matn, izoh yoki markdown bo'lmasin:\n"
    '[{"name": "Taom nomi", "price": 25000, "category": "Bo\'lim nomi yoki bo\'sh satr"}]\n'
    "Narxni faqat butun son qilib yoz (so'mda, vergul/bo'shliqsiz). Agar menyuda "
    "bo'lim sarlavhasi (masalan \"Birinchi taomlar\", \"Ichimliklar\") ko'rinib tursa, "
    "shuni category maydoniga yoz, aks holda bo'sh satr qoldir. Taom surati, og'irligi "
    "yoki tavsifi haqida hech narsa o'ylab topma — faqat nom va narxni o'qi."
)


class MenuImageAnalyzeView(APIView):
    """
    POST /api/accounts/menu/analyze-image/  (multipart, maydon nomi "file")
    Menyu foto yoki skrinshotini AI (Gemini) orqali o'qib, taom nomi/narxini
    ro'yxat sifatida qaytaradi. Hech narsa saqlanmaydi — admin ko'rib chiqib
    tahrirlagandan keyin natija /products/bulk/ ga yuboriladi.
    """

    permission_classes = [IsRestaurantAdmin]
    parser_classes = [MultiPartParser]

    def post(self, request):
        if not settings.GEMINI_API_KEY:
            return Response(
                {"error": "AI tahlil sozlanmagan — backendning .env fayliga GEMINI_API_KEY qo'shing (bepul: aistudio.google.com/apikey)"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        upload = request.FILES.get("file")
        if not upload:
            return Response({"error": "Fayl topilmadi"}, status=status.HTTP_400_BAD_REQUEST)

        ext = ALLOWED_UPLOAD_TYPES.get(upload.content_type)
        if not ext:
            return Response({"error": "Faqat JPEG, PNG yoki WEBP rasm qabul qilinadi"}, status=status.HTTP_400_BAD_REQUEST)

        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if upload.size > max_bytes:
            return Response({"error": f"Fayl hajmi {settings.MAX_UPLOAD_SIZE_MB}MB dan oshmasligi kerak"}, status=status.HTTP_400_BAD_REQUEST)

        image_bytes = upload.read()
        # generativelanguage.googleapis.com ga ulanish vaqti-vaqti bilan beqaror
        # (timeout yoki 5xx) bo'lishi mumkin — shuning uchun bitta so'rov o'rniga
        # qisqa orada 3 martagacha qayta urinamiz, faqat shundan keyin xato qaytaramiz.
        resp = None
        connection_error = False
        for attempt in range(3):
            connection_error = False
            try:
                resp = requests.post(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
                    f"?key={settings.GEMINI_API_KEY}",
                    json={
                        "contents": [{
                            "parts": [
                                {"text": MENU_IMAGE_PROMPT},
                                {"inline_data": {"mime_type": upload.content_type, "data": base64.b64encode(image_bytes).decode("ascii")}},
                            ]
                        }],
                        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
                    },
                    timeout=15,
                )
            except requests.RequestException:
                connection_error = True

            if not connection_error and resp.status_code < 500:
                break
            if attempt < 2:
                time.sleep(1.5 * (attempt + 1))

        if connection_error:
            return Response(
                {
                    "error": (
                        "AI xizmatiga ulanib bo'lmadi — ba'zi internet tarmoqlarida Google AI "
                        "xizmatiga ulanish beqaror bo'ladi. Telefon mobil internetiga (hotspot) "
                        "yoki VPN'ga ulanib qayta urinib ko'ring, yoki shu taomlarni Excel fayl "
                        "orqali qo'shing."
                    )
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if resp.status_code != 200:
            if resp.status_code == 429:
                message = (
                    "AI xizmatining bugungi bepul limiti tugadi — ertaga qayta urinib ko'ring "
                    "yoki shu taomlarni Excel fayl orqali qo'shing."
                )
            elif resp.status_code == 402:
                message = (
                    "AI xizmati hisobidagi mablag' tugagan — aistudio.google.com/projects'da "
                    "hisobni to'ldiring, yoki shu taomlarni Excel fayl orqali qo'shing."
                )
            elif resp.status_code >= 500:
                message = (
                    "AI xizmati hozir band yoki ulanish beqaror — Telefon mobil internetiga "
                    "(hotspot) yoki VPN'ga ulanib qayta urinib ko'ring, yoki shu taomlarni "
                    "Excel fayl orqali qo'shing."
                )
            else:
                message = "AI tahlili muvaffaqiyatsiz tugadi — backenddagi GEMINI_API_KEY'ni tekshiring"
            return Response({"error": message}, status=status.HTTP_502_BAD_GATEWAY)

        try:
            payload = resp.json()
            text = payload["candidates"][0]["content"]["parts"][0]["text"]
            match = re.search(r"\[.*\]", text, re.DOTALL)
            rows = json.loads(match.group(0) if match else text)
        except (KeyError, IndexError, ValueError, TypeError, json.JSONDecodeError, AttributeError):
            return Response({"error": "AI javobini o'qib bo'lmadi, boshqa rasm bilan qayta urinib ko'ring"}, status=status.HTTP_502_BAD_GATEWAY)

        items = []
        for row in rows if isinstance(rows, list) else []:
            if not isinstance(row, dict):
                continue
            name = str(row.get("name") or "").strip()
            try:
                price = int(float(str(row.get("price") or 0).replace(" ", "").replace(",", "")))
            except (TypeError, ValueError):
                price = 0
            if not name or price <= 0:
                continue
            items.append({"name": name, "price": price, "category": str(row.get("category") or "").strip()})

        if not items:
            return Response(
                {"error": "Rasmdan hech qanday taom aniqlanmadi — rasm aniqroq va yorug'roq bo'lsin"},
                status=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        return Response({"items": items}, status=status.HTTP_200_OK)


class MenuCategoryListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/accounts/categories/   — restoranning menyu bo'limlari (kassir/kuryer/admin o'qiydi)
    POST /api/accounts/categories/   {name, sortOrder} — yangi bo'lim (faqat admin)
    """

    serializer_class = MenuCategorySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsRestaurantAdmin()]
        return [IsStaff()]

    def get_queryset(self):
        return MenuCategory.objects.filter(restaurant=self.request.user.profile.restaurant)

    def perform_create(self, serializer):
        serializer.save(restaurant=self.request.user.profile.restaurant)


class BannerListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsRestaurantAdmin]
    serializer_class = BannerSerializer

    def get_queryset(self):
        return Banner.objects.filter(restaurant=self.request.user.profile.restaurant)

    def perform_create(self, serializer):
        serializer.save(restaurant=self.request.user.profile.restaurant)


class BannerDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsRestaurantAdmin]
    serializer_class = BannerSerializer

    def get_queryset(self):
        return Banner.objects.filter(restaurant=self.request.user.profile.restaurant)


class CustomerRequestOtpView(APIView):
    """
    POST /api/auth/customer/request-otp/ {phone}
    SMS_PROVIDER sozlanmagan bo'lsa (demo/lokal) — kod SMS'siz, javobda (`devCode`) qaytadi.
    Sozlangan bo'lsa — haqiqiy SMS yuboriladi va kod javobda ko'rsatilmaydi.
    """

    permission_classes = [AllowAny]
    throttle_classes = [OtpRequestThrottle]

    def post(self, request):
        phone = (request.data.get("phone") or "").strip()
        if not phone:
            return Response({"error": "Telefon raqam kerak"}, status=400)

        one_minute_ago = timezone.now() - timedelta(seconds=60)
        recent_count = OtpCode.objects.filter(phone=phone, created_at__gte=one_minute_ago).count()
        if recent_count >= 3:
            return Response({"error": "Juda ko'p urinish — bir daqiqadan so'ng qayta urinib ko'ring"}, status=429)

        otp = OtpCode.issue(phone)

        if sms.is_dev_mode():
            return Response({"phone": phone, "devCode": otp.code, "note": "Demo rejim — haqiqiy SMS yuborilmaydi"})

        try:
            sms.send_sms(phone, f"QOZON tasdiqlash kodi: {otp.code}")
        except sms.SmsSendError:
            return Response({"error": "SMS yuborishda xatolik yuz berdi, birozdan so'ng qayta urinib ko'ring"}, status=502)
        return Response({"phone": phone, "note": "Tasdiqlash kodi SMS orqali yuborildi"})


class CustomerVerifyOtpView(APIView):
    """POST /api/auth/customer/verify-otp/ {phone, code} — tasdiqlab, mijoz tokenini qaytaradi."""

    permission_classes = [AllowAny]
    throttle_classes = [OtpVerifyThrottle]

    def post(self, request):
        phone = (request.data.get("phone") or "").strip()
        code = (request.data.get("code") or "").strip()
        otp = OtpCode.objects.filter(phone=phone, code=code, is_used=False).order_by("-created_at").first()
        if not otp or otp.is_expired:
            return Response({"error": "Kod noto'g'ri yoki muddati o'tgan"}, status=400)
        otp.is_used = True
        otp.save(update_fields=["is_used"])
        customer, _ = Customer.objects.get_or_create(phone=phone)
        customer.is_verified = True
        # Har safar OTP bilan qayta tasdiqlanganda token muddati yangi 90 kunga uzaytiriladi —
        # token hech qachon abadiy amal qilmasligi uchun (lekin oddiy foydalanuvchi qayta
        # login qilishga majburlanmaydi, chunki ilova odatda shu muddat ichida qayta ochiladi).
        customer.token_expires_at = default_customer_token_expiry()
        if request.data.get("name") and not customer.name:
            customer.name = request.data["name"]
        customer.save()
        return Response({"phone": customer.phone, "name": customer.name, "token": customer.token})


# ---------------------------------------------------------------------------
# Platforma (super-admin) — yangi restoranlarni ro'yxatdan o'tkazish/boshqarish
# ---------------------------------------------------------------------------

class PlatformLoginView(APIView):
    """POST /api/auth/platform/login/ {username, password} — faqat platforma egasi (superuser)."""

    permission_classes = [AllowAny]
    throttle_classes = [StaffLoginThrottle]

    def post(self, request):
        serializer = PlatformLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(username=serializer.validated_data["username"], password=serializer.validated_data["password"])
        if user is None or not user.is_superuser:
            return Response({"error": "Login yoki parol noto'g'ri"}, status=401)
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {"id": user.id, "username": user.username},
        })


class PlatformMeView(APIView):
    """GET /api/auth/platform/me/ — sahifa yangilanganda sessiyani tiklash uchun."""

    permission_classes = [IsPlatformOwner]

    def get(self, request):
        return Response({"id": request.user.id, "username": request.user.username})


class PlatformRestaurantListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/platform/restaurants/   — platformadagi barcha restoranlar (statistika bilan)
    POST /api/platform/restaurants/   — yangi restoran + uning birinchi admin hisobini yaratadi
    """

    permission_classes = [IsPlatformOwner]
    queryset = Restaurant.objects.all()

    def get_serializer_class(self):
        return PlatformRestaurantCreateSerializer if self.request.method == "POST" else PlatformRestaurantSerializer

    def create(self, request, *args, **kwargs):
        serializer = PlatformRestaurantCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            restaurant = serializer.save()
        data = PlatformRestaurantSerializer(restaurant).data
        data["adminUsername"] = restaurant._admin_username
        return Response(data, status=201)


class PlatformRestaurantDetailView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/platform/restaurants/<id>/ — tafsilot, tahrirlash, faollashtirish/to'xtatish."""

    permission_classes = [IsPlatformOwner]
    queryset = Restaurant.objects.all()

    def get_serializer_class(self):
        return PlatformRestaurantUpdateSerializer if self.request.method == "PATCH" else PlatformRestaurantSerializer

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = PlatformRestaurantUpdateSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(PlatformRestaurantSerializer(instance).data)
