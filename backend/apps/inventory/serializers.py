from decimal import Decimal

from rest_framework import serializers

from apps.accounts.models import Product

from .models import Ingredient, IngredientCatalog, RecipeItem, StockMovement


class IngredientSerializer(serializers.ModelSerializer):
    stockQty = serializers.DecimalField(source="stock_qty", max_digits=10, decimal_places=3)
    lowStockThreshold = serializers.DecimalField(
        source="low_stock_threshold", max_digits=10, decimal_places=3, required=False, default=0
    )
    costPerUnit = serializers.IntegerField(source="cost_per_unit", required=False, default=0)
    barcode = serializers.CharField(required=False, allow_blank=True, default="")
    isLow = serializers.SerializerMethodField()

    class Meta:
        model = Ingredient
        fields = ["id", "name", "unit", "barcode", "stockQty", "lowStockThreshold", "costPerUnit", "isLow", "is_active"]

    def get_isLow(self, obj):
        return obj.stock_qty <= obj.low_stock_threshold


class ReceiveStockSerializer(serializers.Serializer):
    """Shtrix kod skanerlanganda yoki 'Kirim' tugmasi bosilganda ishlatiladi — bitta
    so'rovda ham miqdorni, ham (agar yetkazib beruvchi narxni o'zgartirgan bo'lsa) narxni
    yangilaydi, StockMovement orqali audit yozuvi bilan birga."""

    quantity = serializers.DecimalField(max_digits=10, decimal_places=3, min_value=Decimal("0.001"))
    costPerUnit = serializers.IntegerField(source="cost_per_unit", required=False, min_value=0)
    note = serializers.CharField(required=False, allow_blank=True, default="")


class IngredientCatalogSerializer(serializers.ModelSerializer):
    categoryLabel = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = IngredientCatalog
        fields = ["id", "name", "unit", "category", "categoryLabel", "barcode"]


class RecipeItemSerializer(serializers.ModelSerializer):
    productId = serializers.PrimaryKeyRelatedField(source="product", queryset=Product.objects.all())
    productName = serializers.CharField(source="product.name", read_only=True)
    ingredientId = serializers.PrimaryKeyRelatedField(source="ingredient", queryset=Ingredient.objects.all())
    ingredientName = serializers.CharField(source="ingredient.name", read_only=True)
    ingredientUnit = serializers.CharField(source="ingredient.unit", read_only=True)
    quantityPerUnit = serializers.DecimalField(
        source="quantity_per_unit", max_digits=10, decimal_places=3, min_value=Decimal("0.001")
    )

    class Meta:
        model = RecipeItem
        fields = ["id", "productId", "productName", "ingredientId", "ingredientName", "ingredientUnit", "quantityPerUnit"]

    def validate(self, attrs):
        restaurant = self.context["restaurant"]
        product = attrs.get("product") or getattr(self.instance, "product", None)
        ingredient = attrs.get("ingredient") or getattr(self.instance, "ingredient", None)
        if product and product.restaurant_id != restaurant.id:
            raise serializers.ValidationError({"productId": "Mahsulot topilmadi"})
        if ingredient and ingredient.restaurant_id != restaurant.id:
            raise serializers.ValidationError({"ingredientId": "Xomashyo topilmadi"})
        return attrs


class StockMovementSerializer(serializers.ModelSerializer):
    ingredientId = serializers.PrimaryKeyRelatedField(source="ingredient", queryset=Ingredient.objects.all())
    ingredientName = serializers.CharField(source="ingredient.name", read_only=True)
    changeQty = serializers.DecimalField(source="change_qty", max_digits=10, decimal_places=3)
    reasonLabel = serializers.CharField(source="get_reason_display", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    createdBy = serializers.SerializerMethodField()

    class Meta:
        model = StockMovement
        fields = ["id", "ingredientId", "ingredientName", "changeQty", "reason", "reasonLabel", "note", "createdAt", "createdBy"]

    def validate_ingredientId(self, value):
        restaurant = self.context["restaurant"]
        if value.restaurant_id != restaurant.id:
            raise serializers.ValidationError("Xomashyo topilmadi")
        return value

    def get_createdBy(self, obj):
        if not obj.created_by_id:
            return None
        profile = getattr(obj.created_by, "profile", None)
        return (profile.display_name if profile else None) or obj.created_by.username
