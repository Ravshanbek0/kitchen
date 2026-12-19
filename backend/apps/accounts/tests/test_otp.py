from rest_framework.test import APIClient

from apps.accounts.models import OtpCode


def test_request_otp_returns_dev_code_when_no_sms_provider_configured(db, settings):
    settings.SMS_PROVIDER = ""
    client = APIClient()
    res = client.post("/api/auth/customer/request-otp/", {"phone": "+998901112233"}, format="json")

    assert res.status_code == 200
    assert "devCode" in res.json()
    assert OtpCode.objects.filter(phone="+998901112233").exists()


def test_verify_otp_with_correct_code_succeeds(db):
    client = APIClient()
    code = client.post("/api/auth/customer/request-otp/", {"phone": "+998901112244"}, format="json").json()["devCode"]

    res = client.post("/api/auth/customer/verify-otp/", {"phone": "+998901112244", "code": code}, format="json")

    assert res.status_code == 200
    assert "token" in res.json()


def test_verify_otp_with_wrong_code_fails(db):
    client = APIClient()
    client.post("/api/auth/customer/request-otp/", {"phone": "+998901112255"}, format="json")

    res = client.post("/api/auth/customer/verify-otp/", {"phone": "+998901112255", "code": "0000"}, format="json")

    assert res.status_code == 400


def test_a_used_otp_code_cannot_be_reused(db):
    client = APIClient()
    code = client.post("/api/auth/customer/request-otp/", {"phone": "+998901112266"}, format="json").json()["devCode"]
    client.post("/api/auth/customer/verify-otp/", {"phone": "+998901112266", "code": code}, format="json")

    res = client.post("/api/auth/customer/verify-otp/", {"phone": "+998901112266", "code": code}, format="json")

    assert res.status_code == 400


def test_requesting_otp_too_many_times_is_rate_limited(db):
    client = APIClient()
    phone = "+998901112277"
    for _ in range(3):
        res = client.post("/api/auth/customer/request-otp/", {"phone": phone}, format="json")
        assert res.status_code == 200

    blocked = client.post("/api/auth/customer/request-otp/", {"phone": phone}, format="json")
    assert blocked.status_code == 429
