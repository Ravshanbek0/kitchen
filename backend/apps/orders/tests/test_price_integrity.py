from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from apps.accounts.models import Customer
from apps.orders.models import Order
from apps.orders.serializers import DEFAULT_DELIVERY_FEE, recompute_items_and_subtotal


def test_recompute_ignores_client_supplied_price(restaurant, product):
    tampered = [{"id": product.id, "name": "SOXTA NOM", "price": 1, "quantity": 2}]

    items, subtotal = recompute_items_and_subtotal(restaurant, tampered)

    assert items == [{"id": product.id, "name": product.name, "price": product.price, "quantity": 2, "ready": False}]
    assert subtotal == product.price * 2


def test_recompute_merges_duplicate_lines_for_the_same_product(restaurant, product):
    items, subtotal = recompute_items_and_subtotal(
        restaurant, [{"id": product.id, "quantity": 1}, {"id": product.id, "quantity": 2}]
    )
    assert items == [{"id": product.id, "name": product.name, "price": product.price, "quantity": 3, "ready": False}]
    assert subtotal == product.price * 3


def test_recompute_rejects_an_inactive_product(restaurant, product):
    product.is_active = False
    product.save()
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [{"id": product.id, "quantity": 1}])


def test_recompute_rejects_a_product_from_another_restaurant(restaurant, other_restaurant, product):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(other_restaurant, [{"id": product.id, "quantity": 1}])


def test_recompute_rejects_an_empty_cart(restaurant):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [])


def test_recompute_rejects_a_non_positive_quantity(restaurant, product):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [{"id": product.id, "quantity": 0}])


def test_client_supplied_delivery_fee_is_ignored_and_server_sets_it(restaurant, product):
    """Mijoz deliveryFee: 0 yuborib, yetkazishni bepul qilib olmasligi kerak — narx
    har doim serverda qattiq belgilangan qiymatdan olinadi."""
    customer = Customer.objects.create(phone="+998900000900", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "delivery",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "address": "Toshkent",
        "deliveryFee": 0,
        "items": [{"id": product.id, "quantity": 1}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 201

    order = Order.objects.get(order_id=res.json()["id"])
    assert order.delivery_fee == DEFAULT_DELIVERY_FEE
    assert order.total == product.price + DEFAULT_DELIVERY_FEE


def test_pickup_order_has_no_delivery_fee_even_if_client_sends_one(restaurant, product):
    customer = Customer.objects.create(phone="+998900000901", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "deliveryFee": 9999,
        "items": [{"id": product.id, "quantity": 1}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 201

    order = Order.objects.get(order_id=res.json()["id"])
    assert order.delivery_fee == 0
    assert order.total == product.price


def test_online_orders_are_rejected_when_admin_turned_the_toggle_off(restaurant, product):
    """Admin "Sozlamalar"da "Onlayn buyurtmalar"ni o'chirgan bo'lsa, bu tugma avval
    hech qayerda tekshirilmagani uchun buyurtma baribir qabul qilinaverar edi."""
    restaurant.settings = {**restaurant.settings, "online": False}
    restaurant.save(update_fields=["settings"])
    customer = Customer.objects.create(phone="+998900000902", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "items": [{"id": product.id, "quantity": 1}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 400
    assert not Order.objects.filter(restaurant=restaurant).exists()


def test_order_creation_rejects_an_expired_customer_token(restaurant, product):
    """Mijoz tokeni avval hech qachon eskirmas edi. Muddati o'tgan token bilan yangi
    buyurtma ham berib bo'lmasligi kerak — qayta OTP bilan tasdiqlash talab qilinadi."""
    customer = Customer.objects.create(
        phone="+998900000903", is_verified=True, token_expires_at=timezone.now() - timedelta(days=1)
    )
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "items": [{"id": product.id, "quantity": 1}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 400
    assert not Order.objects.filter(restaurant=restaurant).exists()
