from rest_framework.test import APIClient


def test_refresh_token_issues_a_new_access_token(admin_user):
    """Xodim ilovalari smena o'rtasida (access token eskirganda) shu orqali qayta login
    qilmasdan yangi access token olishi kerak."""
    client = APIClient()
    login = client.post(
        "/api/auth/staff/login/", {"username": admin_user.username, "password": "parol12345"}, format="json"
    )
    assert login.status_code == 200
    refresh_token = login.json()["refresh"]

    res = client.post("/api/auth/refresh/", {"refresh": refresh_token}, format="json")
    assert res.status_code == 200
    assert res.json()["access"]


def test_refresh_rejects_an_invalid_token():
    client = APIClient()
    res = client.post("/api/auth/refresh/", {"refresh": "yaroqsiz-token"}, format="json")
    assert res.status_code == 401
