"""Root URL configuration.

All app-facing endpoints live under ``/api/v1/``. OpenAPI schema and the
Swagger UI are served at ``/api/schema/`` and ``/api/docs/``.
"""

from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    # OpenAPI
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    # Versioned API
    path("api/v1/", include(("core.urls", "core"), namespace="v1")),
]
