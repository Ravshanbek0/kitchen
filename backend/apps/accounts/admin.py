from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import User

from .models import Banner, Customer, MenuCategory, OtpCode, Product, Profile, Restaurant


class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False
    extra = 0


class UserAdmin(BaseUserAdmin):
    """Platforma egasi shu yerdan restoran admini/kuryer uchun login+parol yaratadi."""

    inlines = [ProfileInline]
    list_display = ["username", "email", "is_staff", "profile_role", "profile_restaurant"]

    def profile_role(self, obj):
        return getattr(getattr(obj, "profile", None), "role", "—")

    def profile_restaurant(self, obj):
        p = getattr(obj, "profile", None)
        return p.restaurant.name if p and p.restaurant else "—"


admin.site.unregister(User)
admin.site.register(User, UserAdmin)


@admin.register(Restaurant)
class RestaurantAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "is_active", "created_at"]
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Banner)
class BannerAdmin(admin.ModelAdmin):
    list_display = ["title", "restaurant", "is_active", "sort_order"]
    list_filter = ["restaurant", "is_active"]


@admin.register(MenuCategory)
class MenuCategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "restaurant", "sort_order"]
    list_filter = ["restaurant"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "restaurant", "category", "price", "is_active"]
    list_filter = ["restaurant", "category", "is_active"]


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ["phone", "name", "is_verified", "created_at"]


@admin.register(OtpCode)
class OtpCodeAdmin(admin.ModelAdmin):
    list_display = ["phone", "code", "is_used", "created_at"]
