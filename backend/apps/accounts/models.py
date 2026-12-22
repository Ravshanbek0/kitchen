import random
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


def generate_customer_token():
    return secrets.token_urlsafe(24)


# Mijoz tokeni muddatsiz emas — har safar OTP bilan tasdiqlanganda shuncha muddatga uzaytiriladi.
# Shu orqali eski, ishlatilmayotgan qurilmadagi (yoki qayerdandir ko'rib qolingan) token
# abadiy amal qilib qolmaydi; mijoz oddiy ishlatishda esa qayta login qilmasdan davom etaveradi.
CUSTOMER_TOKEN_LIFETIME_DAYS = 90


def default_customer_token_expiry():
    return timezone.now() + timedelta(days=CUSTOMER_TOKEN_LIFETIME_DAYS)


class Restaurant(models.Model):
    """Platformadagi har bir restoran — multi-tenant tizimning asosiy birligi."""

    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    logo_url = models.URLField(blank=True, default="")
    accent_color = models.CharField(max_length=7, default="#d85b36")
    address = models.CharField(max_length=255, blank=True, default="")
    phone = models.CharField(max_length=32, blank=True, default="")
    # Admin panelning "Sozlamalar" sahifasidagi yoqish/o'chirish tugmachalari (bildirishnoma,
    # onlayn buyurtma, avto chek, demo rejim) — erkin kalit-qiymat, yangi tugmacha uchun
    # migratsiya kerak bo'lmasin deb JSON sifatida saqlanadi.
    settings = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Profile(models.Model):
    """Xodim (restoran admini, kassir yoki kuryer) — Django User'ga 1:1 bog'langan."""

    class Role(models.TextChoices):
        RESTAURANT_ADMIN = "restaurant_admin", "Restoran admini"
        CASHIER = "cashier", "Kassir"
        COURIER = "courier", "Kuryer"
        WAITER = "waiter", "Afitsant"
        WAREHOUSE_KEEPER = "warehouse_keeper", "Omborchi"
        KITCHEN = "kitchen", "Oshxona xodimi"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices)
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="staff", null=True, blank=True)
    display_name = models.CharField(max_length=120, blank=True, default="")
    phone = models.CharField(max_length=32, blank=True, default="")
    is_active = models.BooleanField(default=True)
    # QR/taklif havolasi orqali o'zi ro'yxatdan o'tgan xodim uchun False bo'lib yaratiladi —
    # admin "Afitsantlar"/"Kuryerlar"/"Omborchilar" sahifasida tasdiqlamaguncha is_active ham
    # True bo'lmaydi (demak kira olmaydi). Admin o'zi yaratgan xodim uchun doim True.
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.display_name or self.user.username} ({self.get_role_display()})"


class StaffInvite(models.Model):
    """Har restoran+rol uchun bitta doimiy taklif havolasi (token) — admin uni QR kod yoki
    link sifatida afitsant/kuryer/omborchiga beradi, ular shu orqali o'zi ro'yxatdan o'tadi
    (lekin admin tasdiqlamaguncha kira olmaydi — Profile.is_approved'ga qarang). Token
    oshkor bo'lib qolsa, admin "Yangilash" tugmasi bilan eskisini bekor qilib, yangisini
    chiqarishi mumkin."""

    class Role(models.TextChoices):
        WAITER = "waiter", "Afitsant"
        COURIER = "courier", "Kuryer"
        WAREHOUSE_KEEPER = "warehouse_keeper", "Omborchi"

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="staff_invites")
    role = models.CharField(max_length=20, choices=Role.choices)
    token = models.CharField(max_length=43, unique=True, blank=True)
    is_revoked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("restaurant", "role")

    def save(self, *args, **kwargs):
        if not self.token:
            self.token = secrets.token_urlsafe(24)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.restaurant.name} — {self.get_role_display()}"


class Table(models.Model):
    """Restoran zalidagi jismoniy stol — afitsant shu yerga buyurtma ochadi, kassir shu yerni yopadi."""

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="tables")
    number = models.CharField(max_length=10)
    zone = models.CharField(max_length=60, blank=True, default="")
    capacity = models.PositiveSmallIntegerField(default=4)
    is_active = models.BooleanField(default=True)
    # Kassir "Hisobni so'rash"ni bosganda True — mijoz to'lovga tayyor, afitsant endi bu stolga
    # yangi buyurtma qo'shmasligi kerak. Hisob to'liq yopilganda avtomatik False'ga qaytadi.
    payment_requested = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["zone", "number"]
        unique_together = ("restaurant", "number")

    def __str__(self):
        return f"{self.restaurant.name} — Stol {self.number}"


class Banner(models.Model):
    """Mijoz ilovasi headerida ko'rinadigan restoranning o'z aksiya/e'lonlari."""

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="banners")
    title = models.CharField(max_length=140)
    subtitle = models.CharField(max_length=220, blank=True, default="")
    badge = models.CharField(max_length=40, blank=True, default="")
    image_url = models.URLField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "-created_at"]

    def __str__(self):
        return f"{self.restaurant.name} — {self.title}"


class MenuCategory(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=80)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "Menu categories"

    def __str__(self):
        return f"{self.restaurant.name} — {self.name}"


class Product(models.Model):
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="products")
    category = models.ForeignKey(MenuCategory, on_delete=models.SET_NULL, related_name="products", null=True, blank=True)
    name = models.CharField(max_length=140)
    price = models.PositiveIntegerField()
    old_price = models.PositiveIntegerField(null=True, blank=True)
    weight = models.CharField(max_length=40, blank=True, default="")
    time_estimate = models.CharField(max_length=40, blank=True, default="")
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=4.8)
    popular = models.BooleanField(default=False)
    description = models.TextField(blank=True, default="")
    image_url = models.URLField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["category__sort_order", "name"]

    def __str__(self):
        return f"{self.restaurant.name} — {self.name}"


class Customer(models.Model):
    """Telefon raqami tasdiqlangan mijoz — parolsiz, OTP orqali yengil hisob."""

    phone = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120, blank=True, default="")
    is_verified = models.BooleanField(default=False)
    token = models.CharField(max_length=64, unique=True, default=generate_customer_token)
    token_expires_at = models.DateTimeField(default=default_customer_token_expiry)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.phone

    @property
    def token_is_valid(self):
        return self.token_expires_at > timezone.now()


class OtpCode(models.Model):
    """Demo rejimida real SMS o'rniga ekranda ko'rsatiladigan tasdiqlash kodi."""

    phone = models.CharField(max_length=32)
    code = models.CharField(max_length=6)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def issue(cls, phone):
        code = f"{random.randint(1000, 9999)}"
        return cls.objects.create(phone=phone, code=code)

    @property
    def is_expired(self):
        return (timezone.now() - self.created_at).total_seconds() > 600
