from decimal import Decimal

import pytest

from apps.inventory.models import Ingredient, StockMovement
from apps.inventory.services import consume_stock_for_order
from apps.orders.models import Order, OrderTransitionError


def test_consume_stock_deducts_ingredient_by_recipe(delivery_order, ingredient, recipe_item):
    # delivery_order: 2 porsiya, retsept: 1 porsiyaga 0.3 kg guruch -> 0.6 kg sarflanishi kerak
    starting_stock = ingredient.stock_qty

    consume_stock_for_order(delivery_order)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == starting_stock - Decimal("0.6")


def test_consume_stock_logs_a_sale_movement_linked_to_the_order(delivery_order, ingredient, recipe_item):
    consume_stock_for_order(delivery_order)

    movement = StockMovement.objects.get(ingredient=ingredient, order=delivery_order)
    assert movement.reason == StockMovement.Reason.SALE
    assert movement.change_qty == Decimal("-0.600")


def test_consume_stock_is_a_noop_when_product_has_no_recipe(delivery_order, ingredient):
    # recipe_item fixture ataylab berilmagan — bu mahsulot uchun retsept yo'q
    starting_stock = ingredient.stock_qty

    consume_stock_for_order(delivery_order)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == starting_stock
    assert not StockMovement.objects.filter(ingredient=ingredient).exists()


def test_consume_stock_is_a_noop_for_an_order_with_no_items(restaurant, ingredient, recipe_item):
    empty_order = Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP,
        customer_name="Bo'sh", phone="", items=[], subtotal=0, total=0,
    )
    consume_stock_for_order(empty_order)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == 50


def test_advancing_to_preparing_triggers_stock_consumption(delivery_order, ingredient, recipe_item):
    delivery_order.advance(Order.Status.PREPARING)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("50") - Decimal("0.6")


def test_insufficient_stock_blocks_preparing_and_does_not_touch_stock(delivery_order, ingredient, recipe_item):
    """Zaxira yetarli bo'lmasa, taomni tayyorlashni boshlab bo'lmaydi (stop-list) —
    buyurtma PLACED holatida qolishi va zaxira o'zgarmasligi kerak."""
    ingredient.stock_qty = Decimal("0.1")  # kerak: 0.6 kg, mavjud: 0.1 kg
    ingredient.save(update_fields=["stock_qty"])

    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.PREPARING)

    delivery_order.refresh_from_db()
    ingredient.refresh_from_db()
    assert delivery_order.status == Order.Status.PLACED
    assert ingredient.stock_qty == Decimal("0.1")
    assert not StockMovement.objects.filter(order=delivery_order).exists()


def test_cancelling_a_preparing_order_restores_consumed_stock(delivery_order, ingredient, recipe_item):
    """Tayyorlash boshlangandan keyin bekor qilinsa, sarflangan xomashyo ombor
    zaxirasiga qaytarilishi kerak."""
    delivery_order.advance(Order.Status.PREPARING)
    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("50") - Decimal("0.6")

    delivery_order.advance(Order.Status.CANCELLED)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("50")
    assert StockMovement.objects.filter(
        order=delivery_order, reason=StockMovement.Reason.CANCELLED, change_qty=Decimal("0.600")
    ).exists()


def test_cancelling_a_placed_order_does_not_touch_stock(delivery_order, ingredient, recipe_item):
    """Hali PLACED bosqichida (xomashyo sarflanmagan) bekor qilingan buyurtma uchun
    hech narsa qaytarilmasligi kerak — qaytarish uchun avval haqiqatda yechilgan bo'lishi kerak."""
    delivery_order.advance(Order.Status.CANCELLED)

    ingredient.refresh_from_db()
    assert ingredient.stock_qty == Decimal("50")
    assert not StockMovement.objects.filter(order=delivery_order).exists()
