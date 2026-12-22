from decimal import Decimal

from django.db import models as django_models
from django.db import transaction

from apps.orders.models import OrderTransitionError

from .models import Ingredient, RecipeItem, StockMovement


def consume_stock_for_order(order):
    """Oshxona buyurtmani tayyorlashni boshlagan payt (status -> PREPARING) chaqiriladi:
    buyurtmadagi har bir taomning retsepti (RecipeItem) bo'yicha ombordagi xomashyo miqdorini
    kamaytiradi va har bir o'zgarishni StockMovement jurnaliga yozadi. Manba (mijoz ilovasi,
    kassa yoki afitsant) muhim emas — barcha buyurtmalar shu bitta yo'l orqali o'tadi.

    Retsepti yo'q mahsulotlar jim o'tkazib yuboriladi (ombor hali to'liq sozlanmagan bo'lishi
    mumkin) — bu buyurtma oqimini hech qachon to'xtatmasligi kerak. Lekin retsepti BOR
    mahsulot uchun zaxira yetarli bo'lmasa — bu "stop-list": taomni tayyorlashni boshlashdan
    oldin to'xtatiladi (OrderTransitionError), aks holda zaxira sezilmay minusga tushib
    qolaveradi.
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

    quantities = {}
    for item in items:
        product_id = item.get("id")
        try:
            quantity = Decimal(str(item.get("quantity") or item.get("qty") or 0))
        except Exception:
            continue
        if quantity > 0:
            quantities[product_id] = quantities.get(product_id, Decimal("0")) + quantity
    if not quantities:
        return

    required = {}
    for product_id, quantity in quantities.items():
        for ri in by_product.get(product_id, []):
            required[ri.ingredient_id] = required.get(ri.ingredient_id, Decimal("0")) + ri.quantity_per_unit * quantity

    with transaction.atomic():
        # select_for_update — shu xomashyolar uchun boshqa parallel buyurtma shu bir vaqtda
        # zaxirani yechib ulgurmasin (aks holda ikkalasi ham "yetarli" deb o'ylab, zaxira
        # minusga tushib qolishi mumkin edi).
        locked = {ing.id: ing for ing in Ingredient.objects.select_for_update().filter(pk__in=required.keys())}
        for ingredient_id, needed in required.items():
            ingredient = locked.get(ingredient_id)
            if ingredient and ingredient.stock_qty < needed:
                raise OrderTransitionError(
                    f"\"{ingredient.name}\" omborda yetarli emas (kerak: {needed} {ingredient.unit}, "
                    f"mavjud: {ingredient.stock_qty} {ingredient.unit}) — avval ombordan kirim qiling",
                    409,
                )

        for product_id, quantity in quantities.items():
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


def restore_stock_for_cancelled_order(order):
    """Buyurtma bekor qilinganda, agar tayyorlash allaqachon boshlangan bo'lsa (demak
    consume_stock_for_order orqali xomashyo sarflangan), sarflangan miqdorni ombor
    zaxirasiga qaytaradi va buni ham StockMovement jurnaliga yozadi. Hali PLACED
    bosqichida (xomashyo sarflanmagan) bekor qilingan buyurtma uchun hech narsa qaytarilmaydi
    — qaytarish uchun avval haqiqatda yechilgan bo'lishi kerak."""
    movements = StockMovement.objects.filter(order=order, reason=StockMovement.Reason.SALE)
    ingredient_ids = {m.ingredient_id for m in movements}
    if not ingredient_ids:
        return

    with transaction.atomic():
        list(Ingredient.objects.select_for_update().filter(pk__in=ingredient_ids))
        totals = {}
        for movement in movements:
            totals[movement.ingredient_id] = totals.get(movement.ingredient_id, Decimal("0")) - movement.change_qty
        for ingredient_id, restore_qty in totals.items():
            if restore_qty <= 0:
                continue
            Ingredient.objects.filter(pk=ingredient_id).update(
                stock_qty=django_models.F("stock_qty") + restore_qty
            )
            StockMovement.objects.create(
                ingredient_id=ingredient_id,
                change_qty=restore_qty,
                reason=StockMovement.Reason.CANCELLED,
                note=f"{order.order_id} bekor qilindi — sarflangan xomashyo qaytarildi",
                order=order,
            )
