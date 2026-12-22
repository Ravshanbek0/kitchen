from decimal import Decimal

from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Profile
from apps.inventory.models import Ingredient, IngredientCatalog, StockMovement


def auth_client(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def _warehouse_keeper(restaurant, username="test_omborchi"):
    from django.contrib.auth.models import User

    user = User.objects.create_user(username=username, password="parol12345")
    Profile.objects.create(user=user, role=Profile.Role.WAREHOUSE_KEEPER, restaurant=restaurant, display_name=username)
    return user


def test_catalog_was_seeded(db):
    assert IngredientCatalog.objects.count() >= 50


def test_catalog_search_by_name(admin_user):
    client = auth_client(admin_user)
    res = client.get("/api/inventory/catalog/?search=kartoshka")
    assert res.status_code == 200
    names = [item["name"].lower() for item in res.json()]
    assert any("kartoshka" in n for n in names)


def test_catalog_search_by_barcode_no_match_returns_empty(admin_user):
    client = auth_client(admin_user)
    res = client.get("/api/inventory/catalog/?barcode=0000000000000")
    assert res.status_code == 200
    assert res.json() == []


def test_warehouse_keeper_can_create_ingredient(restaurant):
    keeper = _warehouse_keeper(restaurant)
    client = auth_client(keeper)
    res = client.post(
        "/api/inventory/ingredients/",
        {"name": "Yangi sabzavot", "unit": "kg", "stockQty": 10, "lowStockThreshold": 2, "costPerUnit": 5000},
        format="json",
    )
    assert res.status_code == 201


def test_waiter_cannot_create_ingredient(restaurant):
    from django.contrib.auth.models import User

    user = User.objects.create_user(username="test_afitsant2", password="x")
    Profile.objects.create(user=user, role=Profile.Role.WAITER, restaurant=restaurant, display_name="x")
    client = auth_client(user)
    res = client.post(
        "/api/inventory/ingredients/", {"name": "Taqiqlangan", "unit": "kg"}, format="json"
    )
    assert res.status_code == 403


def test_ingredient_created_with_new_barcode_is_added_to_catalog(restaurant):
    keeper = _warehouse_keeper(restaurant, username="test_omborchi2")
    client = auth_client(keeper)
    res = client.post(
        "/api/inventory/ingredients/",
        {"name": "Maxsus sharbat 1L", "unit": "dona", "barcode": "9991112223334", "stockQty": 0},
        format="json",
    )
    assert res.status_code == 201
    assert IngredientCatalog.objects.filter(barcode="9991112223334").exists()


def test_new_catalog_entry_records_which_restaurant_created_it(restaurant):
    """Umumiy katalog har qanday restoran tomonidan yozilishi mumkin bo'lgani uchun — xato
    yoki soxta ma'lumot kiritilsa, kim qo'shganini bilish uchun iz qoldirilishi kerak."""
    keeper = _warehouse_keeper(restaurant, username="test_omborchi_provenance")
    client = auth_client(keeper)
    client.post(
        "/api/inventory/ingredients/",
        {"name": "Provenance sinovi", "unit": "dona", "barcode": "5556667778889", "stockQty": 0},
        format="json",
    )
    entry = IngredientCatalog.objects.get(barcode="5556667778889")
    assert entry.created_by_restaurant_id == restaurant.id


def test_ingredient_with_already_known_barcode_does_not_duplicate_catalog(restaurant):
    IngredientCatalog.objects.create(name="Avvaldan bor", unit="dona", barcode="1231231231231")
    keeper = _warehouse_keeper(restaurant, username="test_omborchi3")
    client = auth_client(keeper)
    client.post(
        "/api/inventory/ingredients/",
        {"name": "Boshqa nom", "unit": "dona", "barcode": "1231231231231", "stockQty": 0},
        format="json",
    )
    assert IngredientCatalog.objects.filter(barcode="1231231231231").count() == 1


def test_ingredient_lookup_by_barcode_is_scoped_to_restaurant(restaurant, other_restaurant):
    Ingredient.objects.create(restaurant=restaurant, name="Kola 1L", unit="dona", barcode="7778889990001")
    Ingredient.objects.create(restaurant=other_restaurant, name="Boshqa restoran tovari", unit="dona", barcode="7778889990001")
    client = auth_client(_warehouse_keeper(restaurant, username="test_omborchi4"))
    res = client.get("/api/inventory/ingredients/?barcode=7778889990001")
    assert res.status_code == 200
    assert len(res.json()) == 1
    assert res.json()[0]["name"] == "Kola 1L"


def test_receive_stock_updates_quantity_and_price_atomically(ingredient):
    keeper = _warehouse_keeper(ingredient.restaurant, username="test_omborchi5")
    client = auth_client(keeper)
    res = client.post(
        f"/api/inventory/ingredients/{ingredient.id}/receive/",
        {"quantity": "20", "costPerUnit": 12000, "note": "Yetkazib beruvchidan"},
        format="json",
    )
    assert res.status_code == 200
    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("70.00")
    assert ingredient.cost_per_unit == 12000
    movement = StockMovement.objects.filter(ingredient=ingredient).latest("id")
    assert movement.change_qty == Decimal("20.000")
    assert movement.reason == StockMovement.Reason.RESTOCK
    assert movement.note == "Yetkazib beruvchidan"


def test_receive_stock_without_cost_per_unit_leaves_price_unchanged(ingredient):
    ingredient.cost_per_unit = 9000
    ingredient.save(update_fields=["cost_per_unit"])
    keeper = _warehouse_keeper(ingredient.restaurant, username="test_omborchi6")
    client = auth_client(keeper)
    res = client.post(f"/api/inventory/ingredients/{ingredient.id}/receive/", {"quantity": "5"}, format="json")
    assert res.status_code == 200
    ingredient.refresh_from_db()
    assert ingredient.cost_per_unit == 9000


def test_receive_stock_rejects_other_restaurants_ingredient(other_restaurant, ingredient):
    keeper = _warehouse_keeper(other_restaurant, username="test_omborchi7")
    client = auth_client(keeper)
    res = client.post(f"/api/inventory/ingredients/{ingredient.id}/receive/", {"quantity": "5"}, format="json")
    assert res.status_code == 404


def test_patching_stock_qty_directly_logs_an_adjustment_movement(ingredient):
    """PATCH orqali stockQty'ni to'g'ridan-to'g'ri o'zgartirish jurnalsiz qolmasligi kerak."""
    keeper = _warehouse_keeper(ingredient.restaurant, username="test_omborchi8")
    client = auth_client(keeper)
    res = client.patch(
        f"/api/inventory/ingredients/{ingredient.id}/",
        {"name": ingredient.name, "unit": ingredient.unit, "stockQty": "9999"},
        format="json",
    )
    assert res.status_code == 200
    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("9999")
    movement = StockMovement.objects.filter(ingredient=ingredient, reason=StockMovement.Reason.ADJUSTMENT).latest("id")
    assert movement.change_qty == Decimal("9999") - Decimal("50")


def test_patching_without_changing_stock_qty_logs_nothing(ingredient):
    keeper = _warehouse_keeper(ingredient.restaurant, username="test_omborchi9")
    client = auth_client(keeper)
    res = client.patch(
        f"/api/inventory/ingredients/{ingredient.id}/",
        {"name": "Yangi nom", "unit": ingredient.unit, "stockQty": str(ingredient.stock_qty)},
        format="json",
    )
    assert res.status_code == 200
    assert not StockMovement.objects.filter(ingredient=ingredient).exists()


def test_recreating_a_soft_deleted_ingredient_with_same_name_reactivates_it(ingredient):
    """O'chirilgan (is_active=False) xomashyo nomini qayta qo'shishga urinilganda, eski
    unique_together xatosi o'rniga mavjud yozuv qayta jonlantirilishi kerak."""
    keeper = _warehouse_keeper(ingredient.restaurant, username="test_omborchi10")
    client = auth_client(keeper)
    client.delete(f"/api/inventory/ingredients/{ingredient.id}/")
    ingredient.refresh_from_db()
    assert ingredient.is_active is False

    res = client.post(
        "/api/inventory/ingredients/",
        {"name": ingredient.name, "unit": "kg", "stockQty": 5},
        format="json",
    )
    assert res.status_code == 201
    ingredient.refresh_from_db()
    assert ingredient.is_active is True
    assert ingredient.stock_qty == Decimal("5")
    assert Ingredient.objects.filter(restaurant=ingredient.restaurant, name=ingredient.name).count() == 1


def test_waiter_cannot_receive_stock(ingredient):
    from django.contrib.auth.models import User

    user = User.objects.create_user(username="test_afitsant3", password="x")
    Profile.objects.create(user=user, role=Profile.Role.WAITER, restaurant=ingredient.restaurant, display_name="x")
    client = auth_client(user)
    res = client.post(f"/api/inventory/ingredients/{ingredient.id}/receive/", {"quantity": "5"}, format="json")
    assert res.status_code == 403


def test_recipe_item_rejects_negative_quantity_per_unit(admin_user, product, ingredient):
    client = auth_client(admin_user)
    res = client.post(
        "/api/inventory/recipe-items/",
        {"productId": product.id, "ingredientId": ingredient.id, "quantityPerUnit": "-0.3"},
        format="json",
    )
    assert res.status_code == 400
