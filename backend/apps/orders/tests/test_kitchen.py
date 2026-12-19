from apps.accounts.models import Table
from apps.orders.models import Order
from apps.orders.tests.test_waiter import auth_client


def _order_with_two_items(restaurant, product, order_type=Order.OrderType.PICKUP, **extra):
    return Order.objects.create(
        restaurant=restaurant,
        order_type=order_type,
        customer_name="Mehmon",
        phone="",
        items=[
            {"id": product.id, "name": product.name, "price": product.price, "quantity": 1, "ready": False},
            {"id": product.id, "name": product.name, "price": product.price, "quantity": 2, "ready": False},
        ],
        subtotal=product.price * 3,
        total=product.price * 3,
        **extra,
    )


def test_kitchen_can_accept_a_new_order_and_is_recorded_as_prepared_by(kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    client = auth_client(kitchen_user)

    res = client.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "preparing"

    order.refresh_from_db()
    assert order.prepared_by_id == kitchen_user.id


def test_kitchen_cannot_cancel_an_order(kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    client = auth_client(kitchen_user)

    res = client.post(f"/api/orders/{order.order_id}/status/", {"status": "cancelled"}, format="json")
    assert res.status_code == 403

    order.refresh_from_db()
    assert order.status == Order.Status.PLACED


def test_cashier_cannot_start_preparation(cashier_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    client = auth_client(cashier_user)

    res = client.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    assert res.status_code == 403

    order.refresh_from_db()
    assert order.status == Order.Status.PLACED


def test_item_ready_requires_order_to_be_in_preparing_stage(kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    client = auth_client(kitchen_user)

    res = client.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    assert res.status_code == 409


def test_order_becomes_ready_only_once_every_item_is_ready(kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    client = auth_client(kitchen_user)
    client.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")

    res = client.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "preparing"
    assert res.json()["items"][0]["ready"] is True
    assert res.json()["items"][1]["ready"] is False

    res = client.post(f"/api/orders/{order.order_id}/item-status/", {"index": 1, "ready": True}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "ready"

    order.refresh_from_db()
    assert order.status == Order.Status.READY


def test_cashier_cannot_toggle_item_ready(cashier_user, kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product)
    auth_client(kitchen_user).post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")

    res = auth_client(cashier_user).post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    assert res.status_code == 403


def test_waiter_confirms_dine_in_handover_but_cashier_cannot(waiter_user, cashier_user, kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product, order_type=Order.OrderType.DINE_IN, is_paid=False)
    kitchen = auth_client(kitchen_user)
    kitchen.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 1, "ready": True}, format="json")
    order.refresh_from_db()
    assert order.status == Order.Status.READY

    # Oshxonadan olish — faqat afitsant/admin, kassir emas.
    denied_pickup = auth_client(cashier_user).post(f"/api/orders/{order.order_id}/status/", {"status": "picked_up"}, format="json")
    assert denied_pickup.status_code == 403

    picked_up = auth_client(waiter_user).post(f"/api/orders/{order.order_id}/status/", {"status": "picked_up"}, format="json")
    assert picked_up.status_code == 200
    assert picked_up.json()["status"] == "picked_up"
    assert picked_up.json()["pickedUpByName"]

    denied = auth_client(cashier_user).post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert denied.status_code == 403

    allowed = auth_client(waiter_user).post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "delivered"
    assert allowed.json()["handedOverByName"]

    order.refresh_from_db()
    assert order.picked_up_by_id == waiter_user.id
    assert order.handed_over_by_id == waiter_user.id


def test_cashier_confirms_pickup_handover_but_waiter_cannot(waiter_user, cashier_user, kitchen_user, restaurant, product):
    order = _order_with_two_items(restaurant, product, order_type=Order.OrderType.PICKUP)
    kitchen = auth_client(kitchen_user)
    kitchen.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 1, "ready": True}, format="json")
    order.refresh_from_db()
    assert order.status == Order.Status.READY

    denied = auth_client(waiter_user).post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert denied.status_code == 403

    allowed = auth_client(cashier_user).post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert allowed.status_code == 200

    order.refresh_from_db()
    assert order.handed_over_by_id == cashier_user.id


def test_table_has_ready_flips_once_the_kitchen_marks_everything_ready(waiter_user, kitchen_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = _order_with_two_items(restaurant, product, order_type=Order.OrderType.DINE_IN, table=table, is_paid=False)

    before = auth_client(waiter_user).get(f"/api/tables/{table.id}/").json()
    assert before["hasReady"] is False

    kitchen = auth_client(kitchen_user)
    kitchen.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json")
    kitchen.post(f"/api/orders/{order.order_id}/item-status/", {"index": 1, "ready": True}, format="json")

    after = auth_client(waiter_user).get(f"/api/tables/{table.id}/").json()
    assert after["hasReady"] is True


def test_restaurant_admin_can_do_every_kitchen_and_handover_step(admin_user, restaurant, product):
    order = _order_with_two_items(restaurant, product, order_type=Order.OrderType.PICKUP)
    client = auth_client(admin_user)

    assert client.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json").status_code == 200
    assert client.post(f"/api/orders/{order.order_id}/item-status/", {"index": 0, "ready": True}, format="json").status_code == 200
    assert client.post(f"/api/orders/{order.order_id}/item-status/", {"index": 1, "ready": True}, format="json").status_code == 200
    res = client.post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert res.status_code == 200
    assert res.json()["status"] == "delivered"
