from django.db import models as django_models
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsRestaurantAdmin, IsRestaurantAdminOrWarehouseKeeper

from .models import Ingredient, IngredientCatalog, RecipeItem, StockMovement
from .serializers import (
    IngredientCatalogSerializer,
    IngredientSerializer,
    ReceiveStockSerializer,
    RecipeItemSerializer,
    StockMovementSerializer,
)


class IngredientCatalogListView(generics.ListAPIView):
    """GET /api/inventory/catalog/?search=go'sht  yoki  ?barcode=4870... — "Yangi xomashyo
    qo'shish" oynasida nomini yoki shtrix kodini qidirib tanlash uchun (restoranga bog'liq
    emas — umumiy ma'lumotnoma)."""

    permission_classes = [IsRestaurantAdminOrWarehouseKeeper]
    serializer_class = IngredientCatalogSerializer

    def get_queryset(self):
        barcode = self.request.query_params.get("barcode")
        if barcode:
            return IngredientCatalog.objects.filter(barcode=barcode)
        search = self.request.query_params.get("search", "").strip()
        qs = IngredientCatalog.objects.all()
        if search:
            qs = qs.filter(name__icontains=search)
        return qs[:20]


class IngredientListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/inventory/ingredients/   — restoranning barcha xomashyolari (zaxira holati bilan)
    POST /api/inventory/ingredients/   {name, unit, barcode, stockQty, lowStockThreshold, costPerUnit} — yangi xomashyo
    """

    permission_classes = [IsRestaurantAdminOrWarehouseKeeper]
    serializer_class = IngredientSerializer

    def get_queryset(self):
        qs = Ingredient.objects.filter(restaurant=self.request.user.profile.restaurant, is_active=True)
        barcode = self.request.query_params.get("barcode")
        if barcode:
            # Qo'l skaneri bilan o'qilgan kod shu restoranning o'z xomashyosida bormi — "Kirim
            # qabul qilish" oynasini narx/miqdor bilan to'g'ridan-to'g'ri ochish uchun.
            qs = qs.filter(barcode=barcode)
        return qs

    def perform_create(self, serializer):
        ingredient = serializer.save(restaurant=self.request.user.profile.restaurant)
        # Shtrix kod bilan qo'shilgan mahsulot umumiy katalogda hali yo'q bo'lsa — keyingi
        # safar tezroq topilishi uchun o'sha yerga ham yozib qo'yamiz (katalog shu tariqa
        # real qo'llanishdan "o'sadi", soxta/tasdiqlanmagan ma'lumot bilan to'ldirilmaydi).
        if ingredient.barcode and not IngredientCatalog.objects.filter(barcode=ingredient.barcode).exists():
            IngredientCatalog.objects.get_or_create(
                name=ingredient.name, defaults={"unit": ingredient.unit, "barcode": ingredient.barcode}
            )


class IngredientDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsRestaurantAdminOrWarehouseKeeper]
    serializer_class = IngredientSerializer

    def get_queryset(self):
        return Ingredient.objects.filter(restaurant=self.request.user.profile.restaurant)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active"])


class IngredientReceiveView(APIView):
    """POST /api/inventory/ingredients/<id>/receive/  {quantity, costPerUnit?, note?}

    Shtrix kod skanerlab mahsulot topilganda yoki "Kirim" tugmasi bosilganda ishlatiladi:
    zaxirani oshiradi va — agar yetkazib beruvchi narxni o'zgartirgan bo'lsa — tannarxni ham
    bitta tranzaksiyada yangilaydi, StockMovement orqali audit yozuvi qoldiradi."""

    permission_classes = [IsRestaurantAdminOrWarehouseKeeper]

    def post(self, request, pk):
        ingredient = get_object_or_404(
            Ingredient.objects.filter(restaurant=request.user.profile.restaurant, is_active=True), pk=pk
        )
        serializer = ReceiveStockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            update_fields = {"stock_qty": django_models.F("stock_qty") + data["quantity"]}
            if "cost_per_unit" in data:
                update_fields["cost_per_unit"] = data["cost_per_unit"]
            Ingredient.objects.filter(pk=ingredient.pk).update(**update_fields)
            StockMovement.objects.create(
                ingredient=ingredient,
                change_qty=data["quantity"],
                reason=StockMovement.Reason.RESTOCK,
                note=data.get("note", ""),
                created_by=request.user,
            )
        ingredient.refresh_from_db()
        return Response(IngredientSerializer(ingredient).data, status=200)


class RecipeItemListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/inventory/recipe-items/?productId=5   — bitta taomning retsepti
    POST /api/inventory/recipe-items/  {productId, ingredientId, quantityPerUnit} — retseptga qator qo'shish
    """

    permission_classes = [IsRestaurantAdmin]
    serializer_class = RecipeItemSerializer

    def get_queryset(self):
        qs = RecipeItem.objects.filter(product__restaurant=self.request.user.profile.restaurant).select_related(
            "product", "ingredient"
        )
        product_id = self.request.query_params.get("productId")
        if product_id:
            qs = qs.filter(product_id=product_id)
        return qs

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "restaurant": self.request.user.profile.restaurant}


class RecipeItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsRestaurantAdmin]
    serializer_class = RecipeItemSerializer

    def get_queryset(self):
        return RecipeItem.objects.filter(product__restaurant=self.request.user.profile.restaurant)

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "restaurant": self.request.user.profile.restaurant}


class StockMovementListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/inventory/movements/?ingredientId=3   — ombor harakatlari jurnali
    POST /api/inventory/movements/  {ingredientId, changeQty, reason, note} — kirim/chiqim/tuzatish qo'shish
         (changeQty RESTOCK uchun musbat, WASTE uchun manfiy beriladi; stockQty shu yerda yangilanadi)
    """

    permission_classes = [IsRestaurantAdminOrWarehouseKeeper]
    serializer_class = StockMovementSerializer

    def get_queryset(self):
        qs = StockMovement.objects.filter(ingredient__restaurant=self.request.user.profile.restaurant).select_related(
            "ingredient", "created_by"
        )
        ingredient_id = self.request.query_params.get("ingredientId")
        if ingredient_id:
            qs = qs.filter(ingredient_id=ingredient_id)
        return qs[:200]

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "restaurant": self.request.user.profile.restaurant}

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ingredient = serializer.validated_data["ingredient"]
        change_qty = serializer.validated_data["change_qty"]
        with transaction.atomic():
            Ingredient.objects.filter(pk=ingredient.pk).update(stock_qty=django_models.F("stock_qty") + change_qty)
            movement = serializer.save(created_by=request.user)
        return Response(StockMovementSerializer(movement).data, status=201)
