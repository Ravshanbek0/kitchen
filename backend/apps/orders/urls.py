from rest_framework.routers import DefaultRouter

from .views import OrderViewSet, TableViewSet

router = DefaultRouter()
router.register("orders", OrderViewSet, basename="order")
router.register("tables", TableViewSet, basename="table")

urlpatterns = router.urls
