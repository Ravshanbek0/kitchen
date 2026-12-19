from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Customer, Table
from apps.orders.models import Order


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def _table_order_payload(table_id, product, quantity=1, client_token=""):
    payload = {"table": table_id, "items": [{"id": product.id, "quantity": quantity}]}
    if client_token:
        payload["clientToken"] = client_token
    return payload


def test_waiter_can_open_table_and_order_stays_unpaid_with_waiter_recorded(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(waiter_user)

    res = client.post("/api/orders/table/", _table_order_payload(table.id, product), format="json")
    assert res.status_code == 201
    body = res.json()
    assert body["isPaid"] is False
    assert body["source"] == "waiter"
    assert body["sourceLabel"] == "Afitsant"
    assert body["waiterName"]

    order = Order.objects.get(order_id=body["id"])
    assert order.waiter_id == waiter_user.id
    assert order.table_id == table.id


def test_waiter_order_requires_waiter_role(cashier_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(cashier_user)
    res = client.post("/api/orders/table/", _table_order_payload(table.id, product), format="json")
    assert res.status_code == 403


def test_duplicate_client_token_does_not_create_a_second_order(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(waiter_user)
    payload = _table_order_payload(table.id, product, client_token="retry-key-1")

    first = client.post("/api/orders/table/", payload, format="json")
    assert first.status_code == 201

    second = client.post("/api/orders/table/", payload, format="json")
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]

    assert Order.objects.filter(table=table).count() == 1


def test_adding_a_second_round_without_token_clash_creates_a_new_order_in_same_session(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(waiter_user)

    client.post("/api/orders/table/", _table_order_payload(table.id, product, client_token="a"), format="json")
    client.post("/api/orders/table/", _table_order_payload(table.id, product, client_token="b"), format="json")

    assert Order.objects.filter(table=table).count() == 2
    table_res = client.get(f"/api/tables/{table.id}/")
    assert table_res.json()["openCount"] == 2


def test_order_source_is_cashier_waiter_or_qr(restaurant, waiter_user, product):
    cashier_order = Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP, customer_name="Mehmon",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    waiter_order = Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.DINE_IN, customer_name="Stol 2", waiter=waiter_user,
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    customer = Customer.objects.create(phone="+998900000001", is_verified=True)
    qr_order = Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.DELIVERY, customer_name="Onlayn mijoz", customer=customer,
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )

    client = auth_client(waiter_user)
    sources = {o["id"]: o["source"] for o in client.get("/api/orders/").json()}
    assert sources[cashier_order.order_id] == "cashier"
    assert sources[waiter_order.order_id] == "waiter"
    assert sources[qr_order.order_id] == "qr"


def test_table_assigned_to_me_is_true_only_for_the_waiter_who_opened_it(waiter_user, restaurant, product):
    from apps.accounts.models import Profile
    from django.contrib.auth.models import User

    other = User.objects.create_user(username="test_afitsant2", password="parol12345")
    Profile.objects.create(user=other, role=Profile.Role.WAITER, restaurant=restaurant, display_name="Boshqa afitsant")

    table = Table.objects.create(restaurant=restaurant, number="1")
    auth_client(waiter_user).post("/api/orders/table/", _table_order_payload(table.id, product), format="json")

    mine = auth_client(waiter_user).get(f"/api/tables/{table.id}/").json()
    assert mine["assignedToMe"] is True

    theirs = auth_client(other).get(f"/api/tables/{table.id}/").json()
    assert theirs["assignedToMe"] is False


def test_waiter_cannot_accept_payment_or_settle_table(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(waiter_user)

    assert client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json").status_code == 403
    assert client.post(f"/api/tables/{table.id}/settle/", {}, format="json").status_code == 403


def test_waiter_can_request_payment(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(waiter_user)
    res = client.post(f"/api/tables/{table.id}/request-payment/", {"requested": True}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "payment_requested"


def test_transfer_moves_open_orders_to_a_free_table(waiter_user, restaurant, product):
    source = Table.objects.create(restaurant=restaurant, number="1")
    target = Table.objects.create(restaurant=restaurant, number="2")
    order = Order.objects.create(
        restaurant=restaurant, table=source, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(waiter_user)

    res = client.post(f"/api/tables/{source.id}/transfer/", {"targetTableId": target.id}, format="json")
    assert res.status_code == 200
    assert res.json()["movedOrders"] == 1

    order.refresh_from_db()
    assert order.table_id == target.id
    assert client.get(f"/api/tables/{source.id}/").json()["status"] == "free"
    assert client.get(f"/api/tables/{target.id}/").json()["status"] == "occupied"


def test_transfer_rejects_when_target_table_is_busy(waiter_user, restaurant, product):
    source = Table.objects.create(restaurant=restaurant, number="1")
    target = Table.objects.create(restaurant=restaurant, number="2")
    for table in (source, target):
        Order.objects.create(
            restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
            customer_name=f"Stol {table.number}",
            items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
            subtotal=product.price, total=product.price,
        )
    client = auth_client(waiter_user)
    res = client.post(f"/api/tables/{source.id}/transfer/", {"targetTableId": target.id}, format="json")
    assert res.status_code == 400


def test_transfer_rejects_when_source_table_has_no_open_orders(waiter_user, restaurant):
    source = Table.objects.create(restaurant=restaurant, number="1")
    target = Table.objects.create(restaurant=restaurant, number="2")
    client = auth_client(waiter_user)
    res = client.post(f"/api/tables/{source.id}/transfer/", {"targetTableId": target.id}, format="json")
    assert res.status_code == 400


def test_cancelling_last_open_order_clears_stale_payment_requested_flag(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1", payment_requested=True)
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(waiter_user)

    res = client.post(f"/api/orders/{order.order_id}/status/", {"status": "cancelled"}, format="json")
    assert res.status_code == 200

    table.refresh_from_db()
    assert table.payment_requested is False
    assert client.get(f"/api/tables/{table.id}/").json()["status"] == "free"


def test_cancelling_one_of_two_open_orders_keeps_payment_requested_flag(waiter_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1", payment_requested=True)
    order1 = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        customer_name="Stol 1", items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(waiter_user)

    res = client.post(f"/api/orders/{order1.order_id}/status/", {"status": "cancelled"}, format="json")
    assert res.status_code == 200

    table.refresh_from_db()
    assert table.payment_requested is True
