import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import MenuCategory, Product


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def test_restaurant_admin_cannot_see_another_restaurants_products(admin_user, product, other_restaurant):
    other_category = MenuCategory.objects.create(restaurant=other_restaurant, name="Boshqa bo'lim")
    other_product = Product.objects.create(restaurant=other_restaurant, category=other_category, name="Begona taom", price=10000)

    client = auth_client(admin_user)
    res = client.get("/api/accounts/products/?all=1")

    ids = [p["id"] for p in res.json()]
    assert product.id in ids
    assert other_product.id not in ids


def test_restaurant_admin_cannot_edit_another_restaurants_product(admin_user, other_restaurant):
    other_category = MenuCategory.objects.create(restaurant=other_restaurant, name="Boshqa bo'lim")
    other_product = Product.objects.create(restaurant=other_restaurant, category=other_category, name="Begona taom", price=10000)

    client = auth_client(admin_user)
    res = client.patch(f"/api/accounts/products/{other_product.id}/", {"price": 1}, format="json")

    assert res.status_code == 404
    other_product.refresh_from_db()
    assert other_product.price == 10000


def test_restaurant_admin_cannot_see_another_restaurants_couriers(admin_user, other_restaurant):
    from django.contrib.auth.models import User

    from apps.accounts.models import Profile

    other_user = User.objects.create_user(username="begona_kuryer", password="x")
    Profile.objects.create(user=other_user, role=Profile.Role.COURIER, restaurant=other_restaurant, display_name="Begona Kuryer")

    client = auth_client(admin_user)
    res = client.get("/api/accounts/couriers/")

    names = [c["displayName"] for c in res.json()]
    assert "Begona Kuryer" not in names


def test_non_admin_role_cannot_create_a_product(courier_user):
    client = auth_client(courier_user)
    res = client.post("/api/accounts/products/", {"name": "Taom", "price": 1000}, format="json")
    assert res.status_code == 403


def test_unauthenticated_request_is_rejected(product):
    client = APIClient()
    res = client.get("/api/accounts/products/?all=1")
    assert res.status_code == 401


def test_admin_cannot_bind_own_product_to_another_restaurants_category(admin_user, product, other_restaurant):
    """categoryId orqali o'z taomini boshqa restoranning bo'limiga bog'lab qo'ya olmasligi kerak."""
    other_category = MenuCategory.objects.create(restaurant=other_restaurant, name="Begona bo'lim")

    client = auth_client(admin_user)
    res = client.patch(f"/api/accounts/products/{product.id}/", {"categoryId": other_category.id}, format="json")

    assert res.status_code == 400
    product.refresh_from_db()
    assert product.category_id != other_category.id


def test_admin_cannot_create_product_in_another_restaurants_category(admin_user, other_restaurant):
    other_category = MenuCategory.objects.create(restaurant=other_restaurant, name="Begona bo'lim")

    client = auth_client(admin_user)
    res = client.post(
        "/api/accounts/products/",
        {"name": "Taom", "price": 1000, "categoryId": other_category.id},
        format="json",
    )
    assert res.status_code == 400


def test_suspended_restaurant_staff_loses_access(admin_user, restaurant, product):
    """Platforma restoranni to'xtatsa (is_active=False), xodimning to'g'ri tokeni
    bo'lsa ham hech qaysi API'ga ruxsat berilmasligi kerak."""
    client = auth_client(admin_user)
    assert client.get("/api/accounts/products/?all=1").status_code == 200

    restaurant.is_active = False
    restaurant.save(update_fields=["is_active"])

    res = client.get("/api/accounts/products/?all=1")
    assert res.status_code == 403


def test_suspended_restaurant_staff_cannot_log_in(admin_user, restaurant):
    restaurant.is_active = False
    restaurant.save(update_fields=["is_active"])

    client = APIClient()
    res = client.post(
        "/api/auth/staff/login/", {"username": admin_user.username, "password": "parol12345"}, format="json"
    )
    assert res.status_code == 403
