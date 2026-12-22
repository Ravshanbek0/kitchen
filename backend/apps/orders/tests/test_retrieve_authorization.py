from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Customer


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_order_with_no_token_and_no_auth_is_not_found(delivery_order):
    client = APIClient()
    res = client.get(f"/api/orders/{delivery_order.order_id}/")
    assert res.status_code == 404


def test_order_is_visible_with_the_owning_customers_token(restaurant, delivery_order):
    customer = Customer.objects.create(phone="+998900000000")
    delivery_order.customer = customer
    delivery_order.save(update_fields=["customer"])

    client = APIClient()
    res = client.get(f"/api/orders/{delivery_order.order_id}/?token={customer.token}")
    assert res.status_code == 200
    assert res.json()["id"] == delivery_order.order_id


def test_order_is_visible_with_the_token_sent_as_a_header(restaurant, delivery_order):
    """Token URL'da emas, X-Customer-Token sarlavhasida yuborilganda ham ishlashi kerak —
    server/proksi loglarida ochiq qolib ketmasligi uchun shu yo'l afzal qilingan."""
    customer = Customer.objects.create(phone="+998900000010")
    delivery_order.customer = customer
    delivery_order.save(update_fields=["customer"])

    client = APIClient()
    res = client.get(f"/api/orders/{delivery_order.order_id}/", HTTP_X_CUSTOMER_TOKEN=customer.token)
    assert res.status_code == 200


def test_order_is_not_visible_with_an_expired_customer_token(restaurant, delivery_order):
    """Mijoz tokeni avval hech qachon eskirmas edi. Endi muddati o'tgan token bilan
    buyurtmani kuzatib bo'lmasligi kerak — mijoz qayta OTP bilan tasdiqlashi kerak."""
    customer = Customer.objects.create(
        phone="+998900000011", token_expires_at=timezone.now() - timedelta(days=1)
    )
    delivery_order.customer = customer
    delivery_order.save(update_fields=["customer"])

    client = APIClient()
    res = client.get(f"/api/orders/{delivery_order.order_id}/?token={customer.token}")
    assert res.status_code == 404


def test_order_is_not_visible_with_a_different_customers_token(restaurant, delivery_order):
    owner = Customer.objects.create(phone="+998900000001")
    stranger = Customer.objects.create(phone="+998900000002")
    delivery_order.customer = owner
    delivery_order.save(update_fields=["customer"])

    client = APIClient()
    res = client.get(f"/api/orders/{delivery_order.order_id}/?token={stranger.token}")
    assert res.status_code == 404


def test_order_is_visible_to_staff_of_the_same_restaurant(admin_user, delivery_order):
    client = auth_client(admin_user)
    res = client.get(f"/api/orders/{delivery_order.order_id}/")
    assert res.status_code == 200


def test_order_is_not_visible_to_staff_of_another_restaurant(other_restaurant, delivery_order):
    from django.contrib.auth.models import User

    from apps.accounts.models import Profile

    other_admin = User.objects.create_user(username="begona_admin", password="x")
    Profile.objects.create(user=other_admin, role=Profile.Role.RESTAURANT_ADMIN, restaurant=other_restaurant)

    client = auth_client(other_admin)
    res = client.get(f"/api/orders/{delivery_order.order_id}/")
    assert res.status_code == 404


def test_sequential_order_ids_cannot_be_enumerated_without_a_token(restaurant, product):
    """Regressiya: avval order_id ketma-ket va ochiq bo'lgani uchun istalgan buyurtmani
    hisob ma'lumotisiz ko'rish mumkin edi. Endi bir nechta buyurtma yaratilsa ham,
    tokensiz hech biri ko'rinmasligi kerak."""
    from apps.orders.models import Order

    orders = [
        Order.objects.create(
            restaurant=restaurant, order_type=Order.OrderType.DELIVERY,
            customer_name=f"Mijoz {i}", phone="+998900000000", address="Toshkent",
            items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
            subtotal=product.price, total=product.price,
        )
        for i in range(3)
    ]
    client = APIClient()
    for order in orders:
        res = client.get(f"/api/orders/{order.order_id}/")
        assert res.status_code == 404
