from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_initiate_cash_payment_succeeds(delivery_order, admin_user):
    client = auth_client(admin_user)
    res = client.post(
        "/api/payments/initiate/", {"orderId": delivery_order.order_id, "provider": "cash"}, format="json"
    )
    assert res.status_code == 201
    assert res.json()["status"] == "paid"


def test_initiate_payment_without_ownership_is_forbidden(delivery_order):
    """order_id ketma-ket va taxmin qilish oson — shuning uchun uning o'zi ruxsat
    hisoblanmaydi: begona (tizimga kirmagan va mijoz tokeni ham mos kelmagan) so'rov
    rad etilishi kerak, va hech qanday Payment yozuvi yaratilmasligi kerak."""
    from apps.payments.models import Payment

    client = APIClient()
    res = client.post(
        "/api/payments/initiate/", {"orderId": delivery_order.order_id, "provider": "cash"}, format="json"
    )
    assert res.status_code == 403
    assert not Payment.objects.filter(order=delivery_order).exists()


def test_initiate_payment_with_an_expired_customer_token_is_forbidden(delivery_order):
    """Mijoz tokeni avval hech qachon eskirmas edi. Muddati o'tgan token bilan to'lov
    boshlab bo'lmasligi kerak."""
    from datetime import timedelta

    from django.utils import timezone

    from apps.accounts.models import Customer
    from apps.payments.models import Payment

    customer = Customer.objects.create(
        phone="+998900000020", token_expires_at=timezone.now() - timedelta(days=1)
    )
    delivery_order.customer = customer
    delivery_order.save(update_fields=["customer"])

    client = APIClient()
    res = client.post(
        "/api/payments/initiate/",
        {"orderId": delivery_order.order_id, "provider": "cash", "customerToken": customer.token},
        format="json",
    )
    assert res.status_code == 403
    assert not Payment.objects.filter(order=delivery_order).exists()


def test_initiate_payment_for_missing_order_is_404(db):
    client = APIClient()
    res = client.post("/api/payments/initiate/", {"orderId": "QZ-9999", "provider": "cash"}, format="json")
    assert res.status_code == 404


def test_initiate_click_payment_without_credentials_is_501(delivery_order, admin_user, settings):
    settings.CLICK_SECRET_KEY = ""
    client = auth_client(admin_user)
    res = client.post(
        "/api/payments/initiate/", {"orderId": delivery_order.order_id, "provider": "click"}, format="json"
    )
    assert res.status_code == 501


def test_click_webhook_without_credentials_is_501(settings):
    settings.CLICK_SECRET_KEY = ""
    client = APIClient()
    res = client.post("/api/payments/webhook/click/", {}, format="json")
    assert res.status_code == 501
