from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Table
from apps.orders.models import Order


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_bulk_create_makes_requested_count_with_sequential_numbers(admin_user, restaurant):
    client = auth_client(admin_user)
    res = client.post("/api/tables/bulk/", {"count": 20, "zone": "VIP xona", "capacity": 6}, format="json")
    assert res.status_code == 201
    data = res.json()
    assert len(data) == 20
    assert {t["zone"] for t in data} == {"VIP xona"}
    assert {t["capacity"] for t in data} == {6}
    assert sorted(int(t["number"]) for t in data) == list(range(1, 21))
    assert Table.objects.filter(restaurant=restaurant).count() == 20


def test_bulk_create_continues_after_existing_numbers(admin_user, restaurant):
    Table.objects.create(restaurant=restaurant, number="1", capacity=4)
    Table.objects.create(restaurant=restaurant, number="2", capacity=4)

    client = auth_client(admin_user)
    res = client.post("/api/tables/bulk/", {"count": 3}, format="json")
    assert res.status_code == 201
    numbers = sorted(int(t["number"]) for t in res.json())
    assert numbers == [3, 4, 5]


def test_bulk_create_skips_numbers_already_taken_mid_range(admin_user, restaurant):
    Table.objects.create(restaurant=restaurant, number="2", capacity=4)

    client = auth_client(admin_user)
    res = client.post("/api/tables/bulk/", {"count": 3, "startNumber": 1}, format="json")
    assert res.status_code == 201
    numbers = sorted(int(t["number"]) for t in res.json())
    assert numbers == [1, 3, 4]


def test_bulk_create_rejects_invalid_count(admin_user):
    client = auth_client(admin_user)
    res = client.post("/api/tables/bulk/", {"count": 0}, format="json")
    assert res.status_code == 400
    res = client.post("/api/tables/bulk/", {"count": 201}, format="json")
    assert res.status_code == 400


def test_bulk_create_requires_restaurant_admin(courier_user):
    client = auth_client(courier_user)
    res = client.post("/api/tables/bulk/", {"count": 5}, format="json")
    assert res.status_code == 403


def test_bulk_create_is_scoped_to_own_restaurant(admin_user, restaurant, other_restaurant):
    Table.objects.create(restaurant=other_restaurant, number="1", capacity=4)

    client = auth_client(admin_user)
    res = client.post("/api/tables/bulk/", {"count": 2}, format="json")
    assert res.status_code == 201
    numbers = sorted(int(t["number"]) for t in res.json())
    assert numbers == [1, 2]
    assert Table.objects.filter(restaurant=restaurant).count() == 2


def _pos_order_payload(product, table_id=None, quantity=1):
    return {
        "orderType": "dine_in" if table_id else "pickup",
        "table": table_id,
        "items": [{"id": product.id, "quantity": quantity}],
    }


def test_pos_order_with_table_stays_unpaid_and_occupies_table(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(admin_user)

    res = client.post("/api/orders/pos/", _pos_order_payload(product, table.id), format="json")
    assert res.status_code == 201
    assert res.json()["isPaid"] is False

    order = Order.objects.get(order_id=res.json()["id"])
    assert order.is_paid is False
    assert order.table_id == table.id

    table_res = client.get(f"/api/tables/{table.id}/")
    assert table_res.json()["status"] == "occupied"
    assert table_res.json()["openTotal"] == product.price


def test_pos_order_without_table_is_paid_immediately(admin_user, product):
    client = auth_client(admin_user)
    res = client.post("/api/orders/pos/", _pos_order_payload(product), format="json")
    assert res.status_code == 201
    assert res.json()["isPaid"] is True


def test_pay_full_cash_settles_table_and_frees_it(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)

    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price, "cardAmount": 0}, format="json")
    assert res.status_code == 200
    body = res.json()
    assert body["settled"] is True
    assert body["remaining"] == 0

    order.refresh_from_db()
    assert order.is_paid is True
    assert order.paid_amount == product.price
    assert order.payment_method == "cash"

    table_res = client.get(f"/api/tables/{table.id}/")
    assert table_res.json()["status"] == "free"


def test_pay_partial_amount_keeps_table_occupied(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.PICKED_UP,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 2}],
        subtotal=product.price * 2, total=product.price * 2,
    )
    client = auth_client(admin_user)

    half = product.price
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": half, "cardAmount": 0}, format="json")
    assert res.status_code == 200
    body = res.json()
    assert body["settled"] is False
    assert body["remaining"] == product.price

    table_res = client.get(f"/api/tables/{table.id}/").json()
    assert table_res["status"] == "occupied"
    assert table_res["openPaid"] == half
    assert table_res["openTotal"] == product.price * 2


def test_pay_mixed_cash_and_card_across_two_orders(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order1 = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    order2 = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)

    res = client.post(
        f"/api/tables/{table.id}/pay/",
        {"cashAmount": product.price, "cardAmount": product.price},
        format="json",
    )
    assert res.status_code == 200
    assert res.json()["settled"] is True

    order1.refresh_from_db()
    order2.refresh_from_db()
    assert order1.is_paid and order2.is_paid
    assert order1.payment_method == "mixed"


def test_pay_rejects_amount_larger_than_bill(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price + 1000}, format="json")
    assert res.status_code == 400


def test_pay_rejects_when_waiter_has_not_picked_up_food(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.READY,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json")
    assert res.status_code == 409


def test_pay_succeeds_once_waiter_picked_up_food(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.PICKED_UP,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json")
    assert res.status_code == 200
    order.refresh_from_db()
    assert order.is_paid is True


def test_settle_rejects_when_waiter_has_not_picked_up_food(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.PREPARING,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/settle/", {}, format="json")
    assert res.status_code == 409


def test_pay_rejects_when_no_open_bill(admin_user, restaurant):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": 1000}, format="json")
    assert res.status_code == 400


def test_settle_rejects_an_unknown_payment_method(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/settle/", {"paymentMethod": "bitcoin_xyz"}, format="json")
    assert res.status_code == 400
    order.refresh_from_db()
    assert order.is_paid is False


def test_request_payment_toggles_status(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)

    res = client.post(f"/api/tables/{table.id}/request-payment/", {"requested": True}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "payment_requested"

    res = client.post(f"/api/tables/{table.id}/request-payment/", {"requested": False}, format="json")
    assert res.json()["status"] == "occupied"
