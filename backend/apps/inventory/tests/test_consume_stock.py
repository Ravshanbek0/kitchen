from decimal import Decimal

from apps.inventory.models import StockMovement
from apps.inventory.services import consume_stock_for_order
from apps.orders.models import Order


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
