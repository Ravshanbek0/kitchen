"""Admin tomonidan xodim (kuryer/kassir/oshxona/afitsant/omborchi) parolini qayta
o'rnatish — PATCH orqali {password} yuborilsa, shu xodimning loginiga yangi parol
qo'yiladi; boshqa restoran xodimiga yoki juda qisqa parolga ruxsat berilmaydi.
"""

import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Profile

ENDPOINTS = {
    Profile.Role.COURIER: "couriers",
    Profile.Role.CASHIER: "cashiers",
    Profile.Role.KITCHEN: "kitchen-staff",
    Profile.Role.WAITER: "waiters",
    Profile.Role.WAREHOUSE_KEEPER: "warehouse-keepers",
}


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def _make_staff(restaurant, role, username):
    user = User.objects.create_user(username=username, password="eskiparol1")
    Profile.objects.create(user=user, role=role, restaurant=restaurant, display_name=username, is_approved=True)
    return user


@pytest.mark.parametrize("role", list(ENDPOINTS))
def test_admin_can_reset_staff_password(admin_user, restaurant, role):
    staff_user = _make_staff(restaurant, role, f"xodim_{role}")
    client = auth_client(admin_user)

    res = client.patch(f"/api/accounts/{ENDPOINTS[role]}/{staff_user.id}/", {"password": "yangiparol9"}, format="json")
    assert res.status_code == 200

    staff_user.refresh_from_db()
    assert staff_user.check_password("yangiparol9")
    assert not staff_user.check_password("eskiparol1")


@pytest.mark.parametrize("role", list(ENDPOINTS))
def test_password_reset_rejects_too_short_password(admin_user, restaurant, role):
    staff_user = _make_staff(restaurant, role, f"xodim2_{role}")
    client = auth_client(admin_user)

    res = client.patch(f"/api/accounts/{ENDPOINTS[role]}/{staff_user.id}/", {"password": "abc"}, format="json")
    assert res.status_code == 400

    staff_user.refresh_from_db()
    assert staff_user.check_password("eskiparol1")


def test_admin_cannot_reset_password_of_another_restaurants_staff(admin_user, other_restaurant):
    staff_user = _make_staff(other_restaurant, Profile.Role.CASHIER, "boshqa_kassir")
    client = auth_client(admin_user)

    res = client.patch(f"/api/accounts/cashiers/{staff_user.id}/", {"password": "yangiparol9"}, format="json")
    assert res.status_code == 404

    staff_user.refresh_from_db()
    assert staff_user.check_password("eskiparol1")
