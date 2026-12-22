from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.orders.models import Order


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_placed_order_is_invisible_to_couriers_until_kitchen_accepts(delivery_order, courier_user):
    """Mijoz -> oshxona qabul qiladi -> shundan keyingina kuryerga ko'rinadi: hali PLACED
    bo'lgan buyurtma kuryer ro'yxatida umuman chiqmasligi, va uni qabul/rad eta olmasligi kerak."""
    client = auth_client(courier_user)

    listed_ids = [o["id"] for o in client.get("/api/orders/").json()]
    assert delivery_order.order_id not in listed_ids

    # Kuryer ro'yxatida ko'rinmagani uchun, u uchun bu buyurtma shunchaki mavjud emas (404) —
    # 409 emas, chunki "ko'rinmaydi" bilan "ko'rinadi-yu lekin hozir band" orasidagi farq aniq.
    res = client.post(f"/api/orders/{delivery_order.order_id}/decline/")
    assert res.status_code == 404

    res = client.post(f"/api/orders/{delivery_order.order_id}/accept/")
    assert res.status_code == 404


def test_courier_can_decline_an_open_order_and_it_disappears_from_their_list(delivery_order, courier_user):
    delivery_order.advance(Order.Status.PREPARING)
    client = auth_client(courier_user)

    res = client.post(f"/api/orders/{delivery_order.order_id}/decline/")
    assert res.status_code == 200
    assert courier_user in delivery_order.declined_couriers.all()

    listed_ids = [o["id"] for o in client.get("/api/orders/").json()]
    assert delivery_order.order_id not in listed_ids


def test_declining_does_not_hide_the_order_from_other_couriers(delivery_order, courier_user, restaurant):
    from django.contrib.auth.models import User

    from apps.accounts.models import Profile

    delivery_order.advance(Order.Status.PREPARING)
    other = User.objects.create_user(username="boshqa_kuryer2", password="x")
    Profile.objects.create(user=other, role=Profile.Role.COURIER, restaurant=restaurant, display_name="Boshqa")

    auth_client(courier_user).post(f"/api/orders/{delivery_order.order_id}/decline/")

    listed_ids = [o["id"] for o in auth_client(other).get("/api/orders/").json()]
    assert delivery_order.order_id in listed_ids


def test_courier_cannot_decline_an_order_already_accepted(delivery_order, courier_user):
    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    res = auth_client(courier_user).post(f"/api/orders/{delivery_order.order_id}/decline/")
    assert res.status_code == 409


def test_decline_requires_courier_role(delivery_order, waiter_user):
    delivery_order.advance(Order.Status.PREPARING)
    res = auth_client(waiter_user).post(f"/api/orders/{delivery_order.order_id}/decline/")
    assert res.status_code == 403


def test_earnings_sums_only_this_courier_delivered_orders_today(delivery_order, courier_user, restaurant, product):
    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    delivery_order.delivery_fee = 8000
    delivery_order.advance(Order.Status.ON_THE_WAY, staff_user=courier_user, is_courier=True)
    delivery_order.advance(Order.Status.DELIVERED, staff_user=courier_user, is_courier=True)

    other = Order.objects.create(
        restaurant=restaurant,
        order_type=Order.OrderType.DELIVERY,
        customer_name="Ikkinchi mijoz",
        phone="+998900000001",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price,
        total=product.price,
        delivery_fee=5000,
        status=Order.Status.DELIVERED,
        delivered_at=timezone.now(),
    )
    other.save()

    body = auth_client(courier_user).get("/api/orders/earnings/").json()
    assert body["today"]["amount"] == 8000
    assert body["today"]["count"] == 1
    assert body["today"]["average"] == 8000
    assert len(body["history"]) == 1
    assert body["history"][0]["id"] == delivery_order.order_id
    assert body["history"][0]["amount"] == 8000


def test_earnings_requires_courier_role(waiter_user):
    res = auth_client(waiter_user).get("/api/orders/earnings/")
    assert res.status_code == 403
