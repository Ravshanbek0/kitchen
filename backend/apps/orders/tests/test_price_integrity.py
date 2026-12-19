import pytest
from rest_framework.exceptions import ValidationError

from apps.orders.serializers import recompute_items_and_subtotal


def test_recompute_ignores_client_supplied_price(restaurant, product):
    tampered = [{"id": product.id, "name": "SOXTA NOM", "price": 1, "quantity": 2}]

    items, subtotal = recompute_items_and_subtotal(restaurant, tampered)

    assert items == [{"id": product.id, "name": product.name, "price": product.price, "quantity": 2, "ready": False}]
    assert subtotal == product.price * 2


def test_recompute_merges_duplicate_lines_for_the_same_product(restaurant, product):
    items, subtotal = recompute_items_and_subtotal(
        restaurant, [{"id": product.id, "quantity": 1}, {"id": product.id, "quantity": 2}]
    )
    assert items == [{"id": product.id, "name": product.name, "price": product.price, "quantity": 3, "ready": False}]
    assert subtotal == product.price * 3


def test_recompute_rejects_an_inactive_product(restaurant, product):
    product.is_active = False
    product.save()
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [{"id": product.id, "quantity": 1}])


def test_recompute_rejects_a_product_from_another_restaurant(restaurant, other_restaurant, product):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(other_restaurant, [{"id": product.id, "quantity": 1}])


def test_recompute_rejects_an_empty_cart(restaurant):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [])


def test_recompute_rejects_a_non_positive_quantity(restaurant, product):
    with pytest.raises(ValidationError):
        recompute_items_and_subtotal(restaurant, [{"id": product.id, "quantity": 0}])
