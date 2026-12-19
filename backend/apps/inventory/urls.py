from django.urls import path

from . import views

inventory_urlpatterns = [
    path("catalog/", views.IngredientCatalogListView.as_view()),
    path("ingredients/", views.IngredientListCreateView.as_view()),
    path("ingredients/<int:pk>/", views.IngredientDetailView.as_view()),
    path("ingredients/<int:pk>/receive/", views.IngredientReceiveView.as_view()),
    path("recipe-items/", views.RecipeItemListCreateView.as_view()),
    path("recipe-items/<int:pk>/", views.RecipeItemDetailView.as_view()),
    path("movements/", views.StockMovementListCreateView.as_view()),
]
