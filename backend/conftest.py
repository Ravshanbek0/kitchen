import pytest
from django.contrib.auth.models import User

from apps.accounts.models import MenuCategory, Product, Profile, Restaurant
from apps.inventory.models import Ingredient, RecipeItem
from apps.orders.models import Order


@pytest.fixture
def restaurant(db):
    return Restaurant.objects.create(name="Test Oshxona", slug="test-oshxona")


@pytest.fixture
def other_restaurant(db):
    return Restaurant.objects.create(name="Boshqa Restoran", slug="boshqa-restoran")


def _staff_user(restaurant, role, username):
    user = User.objects.create_user(username=username, password="parol12345")
    Profile.objects.create(user=user, role=role, restaurant=restaurant, display_name=username)
    return user


@pytest.fixture
def admin_user(restaurant):
    return _staff_user(restaurant, Profile.Role.RESTAURANT_ADMIN, "test_admin")


@pytest.fixture
def courier_user(restaurant):
    return _staff_user(restaurant, Profile.Role.COURIER, "test_kuryer")


@pytest.fixture
def waiter_user(restaurant):
    return _staff_user(restaurant, Profile.Role.WAITER, "test_afitsant")


@pytest.fixture
def cashier_user(restaurant):
    return _staff_user(restaurant, Profile.Role.CASHIER, "test_kassir")


@pytest.fixture
def kitchen_user(restaurant):
    return _staff_user(restaurant, Profile.Role.KITCHEN, "test_oshxona")


@pytest.fixture
def category(restaurant):
    return MenuCategory.objects.create(restaurant=restaurant, name="Palov turlari")


@pytest.fixture
def product(restaurant, category):
    return Product.objects.create(restaurant=restaurant, category=category, name="Farg'ona palovi", price=42000)


@pytest.fixture
def ingredient(restaurant):
    return Ingredient.objects.create(restaurant=restaurant, name="Guruch", unit="kg", stock_qty=50)


@pytest.fixture
def recipe_item(product, ingredient):
    return RecipeItem.objects.create(product=product, ingredient=ingredient, quantity_per_unit=0.3)


@pytest.fixture
def delivery_order(restaurant, product):
    return Order.objects.create(
        restaurant=restaurant,
        order_type=Order.OrderType.DELIVERY,
        customer_name="Test Mijoz",
        phone="+998900000000",
        address="Toshkent",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 2}],
        subtotal=product.price * 2,
        total=product.price * 2,
    )


@pytest.fixture
def dine_in_order(restaurant, product):
    return Order.objects.create(
        restaurant=restaurant,
        order_type=Order.OrderType.DINE_IN,
        customer_name="Stol 3",
        phone="",
        items=[{"id": product.id, "name": product.name, "price": product.price, "quantity": 1}],
        subtotal=product.price,
        total=product.price,
    )
