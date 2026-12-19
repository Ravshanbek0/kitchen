import pytest

from apps.payments.models import Payment
from apps.payments.providers import CashProvider, ClickProvider, PaymentNotConfiguredError, get_provider


def test_cash_provider_marks_payment_paid_immediately(delivery_order):
    provider = CashProvider()
    result = provider.initiate(delivery_order)
    assert result["payment"].status == Payment.Status.PAID
    assert result["payment"].provider == "cash"
    assert result["payment"].amount == delivery_order.total


def test_click_provider_without_credentials_raises(delivery_order, settings):
    settings.CLICK_SECRET_KEY = ""
    provider = ClickProvider()
    with pytest.raises(PaymentNotConfiguredError):
        provider.initiate(delivery_order)
    # Muvaffaqiyatsiz urinish ham yozib qo'yiladi — auditda ko'rinib turishi uchun.
    assert Payment.objects.filter(order=delivery_order, provider="click", status=Payment.Status.FAILED).exists()


def test_click_webhook_without_credentials_raises(settings):
    settings.CLICK_SECRET_KEY = ""
    provider = ClickProvider()
    with pytest.raises(PaymentNotConfiguredError):
        provider.handle_webhook({})


def test_cash_provider_has_no_webhook():
    with pytest.raises(PaymentNotConfiguredError):
        CashProvider().handle_webhook({})


def test_get_provider_unknown_name_raises():
    with pytest.raises(ValueError):
        get_provider("bitcoin")


def test_get_provider_known_names():
    assert get_provider("cash").name == "cash"
    assert get_provider("click").name == "click"
    assert get_provider("payme").name == "payme"
