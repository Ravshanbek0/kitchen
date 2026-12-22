import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Profile
from apps.orders.models import Order


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


@pytest.fixture
def warehouse_keeper_user(restaurant):
    user = User.objects.create_user(username="test_omborchi", password="parol12345")
    Profile.objects.create(user=user, role=Profile.Role.WAREHOUSE_KEEPER, restaurant=restaurant, display_name="Omborchi")
    return user


@pytest.mark.parametrize(
    "role_fixture", ["courier_user", "kitchen_user", "waiter_user", "warehouse_keeper_user"]
)
def test_only_cashier_or_admin_can_create_pos_order(role_fixture, request, product):
    """Istalgan xodim (kuryer, oshxona, afitsant, omborchi) /api/orders/pos/ orqali
    to'langan buyurtma yarata olmasligi kerak — faqat kassir/admin."""
    user = request.getfixturevalue(role_fixture)
    client = auth_client(user)
    res = client.post(
        "/api/orders/pos/",
        {"orderType": "pickup", "paymentMethod": "cash", "items": [{"id": product.id, "quantity": 1}]},
        format="json",
    )
    assert res.status_code == 403


def test_cashier_can_create_pos_order(cashier_user, product):
    client = auth_client(cashier_user)
    res = client.post(
        "/api/orders/pos/",
        {"orderType": "pickup", "paymentMethod": "cash", "items": [{"id": product.id, "quantity": 1}]},
        format="json",
    )
    assert res.status_code == 201


def test_admin_can_create_pos_order(admin_user, product):
    client = auth_client(admin_user)
    res = client.post(
        "/api/orders/pos/",
        {"orderType": "pickup", "paymentMethod": "cash", "items": [{"id": product.id, "quantity": 1}]},
        format="json",
    )
    assert res.status_code == 201


def test_pos_order_discount_is_persisted_and_applied_to_total(cashier_user, product):
    """Kassir kiritgan chegirma avval hech qayerda saqlanmay, backend uni e'tiborsiz
    qoldirib to'liq summani yozib qo'yar edi."""
    client = auth_client(cashier_user)
    res = client.post(
        "/api/orders/pos/",
        {
            "orderType": "pickup", "paymentMethod": "cash", "discount": 5000,
            "items": [{"id": product.id, "quantity": 1}],
        },
        format="json",
    )
    assert res.status_code == 201
    order = Order.objects.get(order_id=res.json()["id"])
    assert order.discount == 5000
    assert order.subtotal == product.price
    assert order.total == product.price - 5000


def test_pos_order_discount_cannot_exceed_subtotal(cashier_user, product):
    client = auth_client(cashier_user)
    res = client.post(
        "/api/orders/pos/",
        {
            "orderType": "pickup", "paymentMethod": "cash", "discount": 999999,
            "items": [{"id": product.id, "quantity": 1}],
        },
        format="json",
    )
    assert res.status_code == 201
    order = Order.objects.get(order_id=res.json()["id"])
    assert order.discount == product.price
    assert order.total == 0
