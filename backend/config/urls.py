from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def health(request):
    return JsonResponse({"ok": True, "service": "qozon-backend"})


from apps.accounts.urls import accounts_urlpatterns, auth_urlpatterns, platform_urlpatterns, public_urlpatterns
from apps.inventory.urls import inventory_urlpatterns

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    path("api/", include("apps.orders.urls")),
    path("api/public/", include(public_urlpatterns)),
    path("api/auth/", include(auth_urlpatterns)),
    path("api/accounts/", include(accounts_urlpatterns)),
    path("api/inventory/", include(inventory_urlpatterns)),
    path("api/payments/", include("apps.payments.urls")),
    path("api/platform/", include(platform_urlpatterns)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
