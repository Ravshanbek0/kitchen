from django.conf import settings
from django.db import models

from apps.accounts.models import Product, Restaurant


class Ingredient(models.Model):
    """Ombordagi xomashyo birligi — guruch, go'sht, yog' va hokazo."""

    class Unit(models.TextChoices):
        KG = "kg", "Kilogramm"
        LITER = "l", "Litr"
        PIECE = "dona", "Dona"
        GRAM = "g", "Gramm"

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="ingredients")
    name = models.CharField(max_length=120)
    unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.KG)
    # Qadoqlangan mahsulot (ichimlik va h.k.) bo'lsa — qo'l skaneri bilan tez topish uchun.
    barcode = models.CharField(max_length=64, blank=True, default="")
    # 3 xonali kasr — StockMovement.change_qty bilan bir xil aniqlikda, aks holda har bir
    # harakatda yumaloqlash farqi asta-sekin yig'ilib, zaxira hisobini sal-sal siljitib qo'yardi.
    stock_qty = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    low_stock_threshold = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    cost_per_unit = models.PositiveIntegerField(default=0, help_text="so'm/birlik — tannarxni hisoblash uchun")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("restaurant", "name")

    def __str__(self):
        return f"{self.restaurant.name} — {self.name}"


class IngredientCatalog(models.Model):
    """Restoranlarga bog'liq bo'lmagan umumiy mahsulot ma'lumotnomasi — xomashyo qo'shishda
    nomini qo'lda yozib o'tirmaslik uchun qidirib tanlanadi (nomi/birligi avtomatik to'ladi).

    Shtrix kod maydoni haqiqiy UPC/EAN bazasi EMAS — bo'sh boshlanadi va vaqt o'tishi bilan
    xodimlar qo'l skaneri bilan haqiqiy mahsulotni birinchi marta qo'shganda o'zi to'ladi
    (apps/inventory/views.py'dagi IngredientListCreateView.perform_create'ga qarang)."""

    class Category(models.TextChoices):
        VEGETABLE = "vegetable", "Sabzavot va ko'katlar"
        MEAT = "meat", "Go'sht va parranda"
        DAIRY = "dairy", "Sut mahsulotlari"
        GRAIN = "grain", "Don, un va makaron"
        SPICE = "spice", "Ziravorlar va qo'shimchalar"
        OIL = "oil", "Moy va yog'"
        DRINK = "drink", "Ichimliklar"
        OTHER = "other", "Boshqa"

    name = models.CharField(max_length=120, unique=True)
    unit = models.CharField(max_length=10, choices=Ingredient.Unit.choices, default=Ingredient.Unit.KG)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)
    barcode = models.CharField(max_length=64, blank=True, default="")
    # Yozuvni birinchi marta qo'shgan restoran — umumiy katalog ochiq-shartli (har kim o'z
    # xomashyosini qo'shganda "o'sadi"), shuning uchun xato/soxta ma'lumot kiritilsa, kim
    # kiritganini bilish uchun iz (audit) sifatida saqlanadi. Platforma tomonidan oldindan
    # urug'langan yozuvlar uchun bo'sh (restoranga bog'liq emas).
    created_by_restaurant = models.ForeignKey(
        "accounts.Restaurant", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["barcode"], condition=~models.Q(barcode=""), name="unique_nonblank_catalog_barcode"
            ),
        ]

    def __str__(self):
        return self.name


class RecipeItem(models.Model):
    """Bitta taom (Product) uchun — bir porsiyada qancha xomashyo sarflanishi (retsept/BOM)."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="recipe_items")
    ingredient = models.ForeignKey(Ingredient, on_delete=models.CASCADE, related_name="used_in")
    quantity_per_unit = models.DecimalField(max_digits=10, decimal_places=3)

    class Meta:
        unique_together = ("product", "ingredient")
        ordering = ["product__name", "ingredient__name"]

    def __str__(self):
        return f"{self.product.name} — {self.ingredient.name} ({self.quantity_per_unit} {self.ingredient.unit})"


class StockMovement(models.Model):
    """Ombor harakatlari jurnali — har bir kirim/sarf/chiqindi/tuzatish shu yerda qoladi (audit)."""

    class Reason(models.TextChoices):
        RESTOCK = "restock", "Kirim (yetkazib berildi)"
        SALE = "sale", "Sotuv (buyurtma uchun sarf)"
        WASTE = "waste", "Chiqindi / yaroqsiz"
        ADJUSTMENT = "adjustment", "Qo'lda tuzatish (inventarizatsiya)"
        CANCELLED = "cancelled", "Bekor qilingan buyurtma — xomashyo qaytarildi"

    ingredient = models.ForeignKey(Ingredient, on_delete=models.CASCADE, related_name="movements")
    change_qty = models.DecimalField(max_digits=10, decimal_places=3)
    reason = models.CharField(max_length=20, choices=Reason.choices)
    note = models.CharField(max_length=255, blank=True, default="")
    order = models.ForeignKey(
        "orders.Order", on_delete=models.SET_NULL, null=True, blank=True, related_name="stock_movements"
    )
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.ingredient.name} {self.change_qty:+} ({self.get_reason_display()})"
