"""`/api/v1/` URL map. App routers are added in later phases."""

from django.urls import path

from core.views import HealthView

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
]
