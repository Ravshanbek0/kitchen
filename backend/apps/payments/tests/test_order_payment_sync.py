"""`is_paid=True` bo'lib qolgan buyurtmalarda paid_amount va Payment audit yozuvi
haqiqatda ham to'g'ri yaratilishini tekshiradi — qo'lda (brauzerda) sinab topilgan,
avval orders/views.py Payment app bilan bog'lanmagan bo'lib qolgan muammoning tuzatilishi.
"""

from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Customer, Table
from apps.orders.models import Order
from apps.payments.models import Payment


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_public_cash_order_is_not_paid_until_checkout(restaurant, product):
    """Mijoz ilovasidan kelgan naqd pul buyurtmasi checkout paytida HALI to'langan
    bo'lmasligi kerak — pul hali olinmagan (avval bu yerda is_paid=True soxta qo'yilgan,
    haqiqiy xato edi)."""
    customer = Customer.objects.create(phone="+998900000777", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "paymentMethod": "cash",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "items": [{"id": product.id, "quantity": 2}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 201

    order = Order.objects.get(order_id=res.json()["id"])
    assert order.is_paid is False
    assert not Payment.objects.filter(order=order).exists()


def test_public_cash_order_becomes_paid_only_when_handed_over(admin_user, restaurant, product):
    customer = Customer.objects.create(phone="+998900000780", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "paymentMethod": "cash",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "items": [{"id": product.id, "quantity": 2}],
    }
    res = client.post("/api/orders/", payload, format="json")
    order = Order.objects.get(order_id=res.json()["id"])

    staff = auth_client(admin_user)
    staff.post(f"/api/orders/{order.order_id}/status/", {"status": "preparing"}, format="json")
    staff.post(f"/api/orders/{order.order_id}/status/", {"status": "ready"}, format="json")
    res = staff.post(f"/api/orders/{order.order_id}/status/", {"status": "delivered"}, format="json")
    assert res.status_code == 200

    order.refresh_from_db()
    assert order.is_paid is True
    assert order.paid_amount == order.total == product.price * 2

    payment = Payment.objects.get(order=order)
    assert payment.provider == "cash"
    assert payment.status == Payment.Status.PAID
    assert payment.amount == order.total


def test_public_click_order_is_never_marked_paid_without_real_gateway(restaurant, product):
    """Click/Payme hali ulanmagani uchun soxta 'to'landi' hech qachon qo'yilmasligi kerak."""
    customer = Customer.objects.create(phone="+998900000781", is_verified=True)
    client = APIClient()
    payload = {
        "restaurantSlug": restaurant.slug,
        "customerToken": customer.token,
        "orderType": "pickup",
        "paymentMethod": "click",
        "customerName": "Ravshan",
        "phone": customer.phone,
        "items": [{"id": product.id, "quantity": 1}],
    }
    res = client.post("/api/orders/", payload, format="json")
    assert res.status_code == 201
    order = Order.objects.get(order_id=res.json()["id"])
    assert order.is_paid is False
    assert not Payment.objects.filter(order=order).exists()


def test_public_order_payment_sync_is_idempotent_on_retry(restaurant, product):
    """Mijoz ilovasi tarmoq xatosi tufayli yo'q joyda retry qilsa ham (yoki shu order
    ustida sync ikki marta chaqirilsa ham) ikkinchi Payment yozuvi yaratilmaydi."""
    customer = Customer.objects.create(phone="+998900000778", is_verified=True)
    order = Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP, customer=customer,
        payment_method=Order.PaymentMethod.CASH, customer_name="Ravshan", phone=customer.phone,
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price, is_paid=True,
    )
    from apps.orders.views import _sync_cash_payment

    _sync_cash_payment(order)
    _sync_cash_payment(order)
    assert Payment.objects.filter(order=order).count() == 1


def test_pos_order_without_table_gets_paid_amount_and_payment_record(admin_user, restaurant, product):
    client = auth_client(admin_user)
    res = client.post(
        "/api/orders/pos/",
        {"orderType": "pickup", "paymentMethod": "cash", "items": [{"id": product.id, "quantity": 1}]},
        format="json",
    )
    assert res.status_code == 201
    order = Order.objects.get(order_id=res.json()["id"])
    assert order.is_paid is True
    assert order.paid_amount == order.total
    assert Payment.objects.filter(order=order, status=Payment.Status.PAID, amount=order.total).exists()


def test_pos_order_with_table_creates_no_payment_yet(admin_user, restaurant, product):
    """Stolga ochilgan buyurtma hali to'lanmagan — Payment yozuvi faqat kassa to'lovni
    qabul qilganda (pay/settle) yaratilishi kerak."""
    table = Table.objects.create(restaurant=restaurant, number="1")
    client = auth_client(admin_user)
    res = client.post(
        "/api/orders/pos/",
        {"orderType": "dine_in", "table": table.id, "items": [{"id": product.id, "quantity": 1}]},
        format="json",
    )
    assert res.status_code == 201
    order = Order.objects.get(order_id=res.json()["id"])
    assert order.is_paid is False
    assert not Payment.objects.filter(order=order).exists()


def test_table_pay_creates_payment_record_for_applied_amount(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED, customer_name="Stol 1",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json")
    assert res.status_code == 200

    payment = Payment.objects.get(order=order)
    assert payment.provider == "cash"
    assert payment.amount == product.price
    assert payment.status == Payment.Status.PAID


def test_table_pay_partial_then_full_creates_two_payment_records(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED, customer_name="Stol 1",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 2}],
        subtotal=product.price * 2, total=product.price * 2,
    )
    client = auth_client(admin_user)
    client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json")
    client.post(f"/api/tables/{table.id}/pay/", {"cashAmount": product.price}, format="json")

    payments = list(Payment.objects.filter(order=order).order_by("id"))
    assert len(payments) == 2
    assert sum(p.amount for p in payments) == order.total
    order.refresh_from_db()
    assert order.paid_amount == order.total


def test_table_settle_creates_payment_record_for_remaining_balance(admin_user, restaurant, product):
    table = Table.objects.create(restaurant=restaurant, number="1")
    order = Order.objects.create(
        restaurant=restaurant, table=table, order_type=Order.OrderType.DINE_IN, is_paid=False,
        status=Order.Status.DELIVERED, customer_name="Stol 1",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price, total=product.price,
    )
    client = auth_client(admin_user)
    res = client.post(f"/api/tables/{table.id}/settle/", {"paymentMethod": "card"}, format="json")
    assert res.status_code == 200

    order.refresh_from_db()
    assert order.is_paid is True
    assert order.paid_amount == order.total

    payment = Payment.objects.get(order=order)
    assert payment.provider == "card"
    assert payment.amount == order.total
