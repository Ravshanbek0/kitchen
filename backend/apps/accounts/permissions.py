from rest_framework.permissions import BasePermission

from .models import Profile


def _profile(request):
    user = request.user
    if not user or not user.is_authenticated:
        return None
    profile = getattr(user, "profile", None)
    # Restoran platforma tomonidan to'xtatilgan (is_active=False) bo'lsa, uning xodimi
    # hali ham to'g'ri parol/token bilan kirsa ham — hech qaysi rolga ruxsat berilmaydi.
    if profile and profile.restaurant_id and not profile.restaurant.is_active:
        return None
    return profile


class IsRestaurantAdmin(BasePermission):
    message = "Faqat restoran admini uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(profile and profile.is_active and profile.role == Profile.Role.RESTAURANT_ADMIN)


class IsCourier(BasePermission):
    message = "Faqat kuryer uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(profile and profile.is_active and profile.role == Profile.Role.COURIER)


class IsWaiter(BasePermission):
    message = "Faqat afitsant uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(profile and profile.is_active and profile.role == Profile.Role.WAITER)


class IsWarehouseKeeper(BasePermission):
    message = "Faqat omborchi uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(profile and profile.is_active and profile.role == Profile.Role.WAREHOUSE_KEEPER)


class IsRestaurantAdminOrWarehouseKeeper(BasePermission):
    message = "Faqat restoran admini yoki omborchi uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(
            profile
            and profile.is_active
            and profile.role in (Profile.Role.RESTAURANT_ADMIN, Profile.Role.WAREHOUSE_KEEPER)
        )


class IsCashierOrAdmin(BasePermission):
    message = "Faqat kassir yoki restoran admini uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(
            profile and profile.is_active and profile.role in (Profile.Role.RESTAURANT_ADMIN, Profile.Role.CASHIER)
        )


class IsKitchenOrAdmin(BasePermission):
    message = "Faqat oshxona xodimi yoki restoran admini uchun ruxsat berilgan"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(
            profile and profile.is_active and profile.role in (Profile.Role.RESTAURANT_ADMIN, Profile.Role.KITCHEN)
        )


class IsStaff(BasePermission):
    message = "Tizimga kirish talab qilinadi"

    def has_permission(self, request, view):
        profile = _profile(request)
        return bool(profile and profile.is_active)


class IsPlatformOwner(BasePermission):
    """Faqat platforma egasi (Django superuser) — restoranlarni ro'yxatdan o'tkazish/boshqarish uchun."""

    message = "Faqat platforma egasi uchun ruxsat berilgan"

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_superuser)
