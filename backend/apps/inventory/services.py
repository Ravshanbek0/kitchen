from decimal import Decimal

from django.db import models as django_models
from django.db import transaction

from .models import Ingredient, RecipeItem, StockMovement


def consume_stock_for_order(order):
    """Oshxona buyurtmani tayyorlashni boshlagan payt (status -> PREPARING) chaqiriladi:
    buyurtmadagi har bir taomning retsepti (RecipeItem) bo'yicha ombordagi xomashyo miqdorini
    kamaytiradi va har bir o'zgarishni StockMovement jurnaliga yozadi. Manba (mijoz ilovasi,
    kassa yoki afitsant) muhim emas — barcha buyurtmalar shu bitta yo'l orqali o'tadi.

    Retsepti yo'q mahsulotlar jim o'tkazib yuboriladi (ombor hali to'liq sozlanmagan bo'lishi
    mumkin) — bu buyurtma oqimini hech qachon to'xtatmasligi kerak.
    """
    items = order.items or []
    product_ids = [item.get("id") for item in items if item.get("id")]
    if not product_ids:
        return

    recipe_items = RecipeItem.objects.filter(product_id__in=product_ids).select_related("ingredient")
    by_product = {}
    for ri in recipe_items:
        by_product.setdefault(ri.product_id, []).append(ri)
    if not by_product:
        return

    with transaction.atomic():
        for item in items:
            product_id = item.get("id")
            try:
                quantity = Decimal(str(item.get("quantity") or item.get("qty") or 0))
            except Exception:
                continue
            if quantity <= 0:
                continue
            for ri in by_product.get(product_id, []):
                change = -(ri.quantity_per_unit * quantity)
                Ingredient.objects.filter(pk=ri.ingredient_id).update(
                    stock_qty=django_models.F("stock_qty") + change
                )
                StockMovement.objects.create(
                    ingredient_id=ri.ingredient_id,
                    change_qty=change,
                    reason=StockMovement.Reason.SALE,
                    note=f"{order.order_id} buyurtmasi",
                    order=order,
                )
