from rest_framework.test import APIClient


def test_initiate_cash_payment_succeeds(delivery_order):
    client = APIClient()
    res = client.post(
        "/api/payments/initiate/", {"orderId": delivery_order.order_id, "provider": "cash"}, format="json"
    )
    assert res.status_code == 201
    assert res.json()["status"] == "paid"


def test_initiate_payment_for_missing_order_is_404(db):
    client = APIClient()
    res = client.post("/api/payments/initiate/", {"orderId": "QZ-9999", "provider": "cash"}, format="json")
    assert res.status_code == 404


def test_initiate_click_payment_without_credentials_is_501(delivery_order, settings):
    settings.CLICK_SECRET_KEY = ""
    client = APIClient()
    res = client.post(
        "/api/payments/initiate/", {"orderId": delivery_order.order_id, "provider": "click"}, format="json"
    )
    assert res.status_code == 501


def test_click_webhook_without_credentials_is_501(settings):
    settings.CLICK_SECRET_KEY = ""
    client = APIClient()
    res = client.post("/api/payments/webhook/click/", {}, format="json")
    assert res.status_code == 501
