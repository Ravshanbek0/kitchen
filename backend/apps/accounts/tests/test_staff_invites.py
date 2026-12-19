from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Profile, StaffInvite


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_admin_can_fetch_or_create_invite_for_role(admin_user, restaurant):
    client = auth_client(admin_user)
    res = client.get("/api/accounts/invites/waiter/")
    assert res.status_code == 200
    token = res.json()["token"]
    assert token
    # Takroriy so'rov o'sha tokenni qaytaradi — yangisini yaratmaydi.
    res2 = client.get("/api/accounts/invites/waiter/")
    assert res2.json()["token"] == token


def test_unknown_role_is_rejected(admin_user):
    client = auth_client(admin_user)
    res = client.get("/api/accounts/invites/bitcoin/")
    assert res.status_code == 400


def test_rotate_invalidates_old_token(admin_user, restaurant):
    client = auth_client(admin_user)
    old_token = client.get("/api/accounts/invites/courier/").json()["token"]
    new_token = client.post("/api/accounts/invites/courier/rotate/").json()["token"]
    assert new_token != old_token

    public = APIClient()
    assert public.get(f"/api/public/invites/{old_token}/").status_code == 404
    assert public.get(f"/api/public/invites/{new_token}/").status_code == 200


def test_revoke_disables_invite(admin_user):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/warehouse_keeper/").json()["token"]
    client.post("/api/accounts/invites/warehouse_keeper/revoke/")

    public = APIClient()
    assert public.get(f"/api/public/invites/{token}/").status_code == 404


def test_public_invite_detail_shows_restaurant_and_role(admin_user, restaurant):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/waiter/").json()["token"]

    public = APIClient()
    res = public.get(f"/api/public/invites/{token}/")
    assert res.status_code == 200
    body = res.json()
    assert body["restaurantName"] == restaurant.name
    assert body["role"] == "waiter"


def test_self_registration_creates_pending_inactive_profile(admin_user, restaurant):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/waiter/").json()["token"]

    public = APIClient()
    res = public.post(
        f"/api/public/invites/{token}/register/",
        {"username": "yangi_afitsant", "password": "parol1234", "displayName": "Aziz", "phone": "+998901112233"},
        format="json",
    )
    assert res.status_code == 201

    profile = Profile.objects.get(user__username="yangi_afitsant")
    assert profile.role == Profile.Role.WAITER
    assert profile.restaurant_id == restaurant.id
    assert profile.is_active is False
    assert profile.is_approved is False


def test_pending_staff_cannot_log_in_until_approved(admin_user, restaurant):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/courier/").json()["token"]

    public = APIClient()
    public.post(
        f"/api/public/invites/{token}/register/",
        {"username": "yangi_kuryer", "password": "parol1234", "displayName": "Olim"},
        format="json",
    )

    login_attempt = public.post(
        "/api/auth/staff/login/", {"username": "yangi_kuryer", "password": "parol1234"}, format="json"
    )
    assert login_attempt.status_code == 401

    profile = Profile.objects.get(user__username="yangi_kuryer")
    client.patch(f"/api/accounts/couriers/{profile.user_id}/", {"isActive": True}, format="json")

    login_after_approval = public.post(
        "/api/auth/staff/login/", {"username": "yangi_kuryer", "password": "parol1234"}, format="json"
    )
    assert login_after_approval.status_code == 200
    profile.refresh_from_db()
    assert profile.is_approved is True


def test_duplicate_username_registration_is_rejected(admin_user, courier_user):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/courier/").json()["token"]

    public = APIClient()
    res = public.post(
        f"/api/public/invites/{token}/register/",
        {"username": courier_user.username, "password": "parol1234", "displayName": "Boshqa"},
        format="json",
    )
    assert res.status_code == 400


def test_admin_can_reject_pending_registration(admin_user, restaurant):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/waiter/").json()["token"]

    public = APIClient()
    public.post(
        f"/api/public/invites/{token}/register/",
        {"username": "rad_etiladigan", "password": "parol1234", "displayName": "X"},
        format="json",
    )
    profile = Profile.objects.get(user__username="rad_etiladigan")

    res = client.delete(f"/api/accounts/waiters/{profile.user_id}/")
    assert res.status_code == 204
    assert not Profile.objects.filter(user__username="rad_etiladigan").exists()


def test_registration_with_revoked_token_fails(admin_user):
    client = auth_client(admin_user)
    token = client.get("/api/accounts/invites/waiter/").json()["token"]
    client.post("/api/accounts/invites/waiter/revoke/")

    public = APIClient()
    res = public.post(
        f"/api/public/invites/{token}/register/",
        {"username": "kechikkan", "password": "parol1234", "displayName": "X"},
        format="json",
    )
    assert res.status_code == 404
