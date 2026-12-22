from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

public_urlpatterns = [
    path("restaurants/", views.RestaurantListView.as_view()),
    path("restaurants/<slug:slug>/", views.RestaurantDetailView.as_view()),
    path("invites/<str:token>/", views.PublicInviteDetailView.as_view()),
    path("invites/<str:token>/register/", views.PublicInviteRegisterView.as_view()),
]

auth_urlpatterns = [
    path("staff/login/", views.StaffLoginView.as_view()),
    # Xodim ilovalari (kassa, oshxona, afitsant, kuryer va h.k.) smena o'rtasida (access
    # token 12 soatdan keyin eskirganda) shu orqali yangi access token oladi — qayta login
    # qilishga majburlanmaydi. Refresh token o'zi (14 kun) staff/login javobida allaqachon
    # qaytariladi, faqat uni almashtiradigan endpoint yo'q edi.
    path("refresh/", TokenRefreshView.as_view()),
    path("me/", views.MeView.as_view()),
    path("customer/request-otp/", views.CustomerRequestOtpView.as_view()),
    path("customer/verify-otp/", views.CustomerVerifyOtpView.as_view()),
    path("platform/login/", views.PlatformLoginView.as_view()),
    path("platform/me/", views.PlatformMeView.as_view()),
]

platform_urlpatterns = [
    path("restaurants/", views.PlatformRestaurantListCreateView.as_view()),
    path("restaurants/<int:pk>/", views.PlatformRestaurantDetailView.as_view()),
]

accounts_urlpatterns = [
    path("restaurant/", views.RestaurantSettingsView.as_view()),
    path("upload/", views.MediaUploadView.as_view()),
    path("couriers/", views.CourierListCreateView.as_view()),
    path("couriers/<int:pk>/", views.CourierDetailView.as_view()),
    path("cashiers/", views.CashierListCreateView.as_view()),
    path("cashiers/<int:pk>/", views.CashierDetailView.as_view()),
    path("kitchen-staff/", views.KitchenStaffListCreateView.as_view()),
    path("kitchen-staff/<int:pk>/", views.KitchenStaffDetailView.as_view()),
    path("waiters/", views.WaiterListCreateView.as_view()),
    path("waiters/<int:pk>/", views.WaiterDetailView.as_view()),
    path("warehouse-keepers/", views.WarehouseKeeperListCreateView.as_view()),
    path("warehouse-keepers/<int:pk>/", views.WarehouseKeeperDetailView.as_view()),
    path("invites/<str:role>/", views.StaffInviteView.as_view()),
    path("invites/<str:role>/rotate/", views.StaffInviteRotateView.as_view()),
    path("invites/<str:role>/revoke/", views.StaffInviteRevokeView.as_view()),
    path("categories/", views.MenuCategoryListCreateView.as_view()),
    path("products/", views.ProductListCreateView.as_view()),
    path("products/bulk/", views.ProductBulkCreateView.as_view()),
    path("products/<int:pk>/", views.ProductDetailView.as_view()),
    path("menu/analyze-image/", views.MenuImageAnalyzeView.as_view()),
    path("banners/", views.BannerListCreateView.as_view()),
    path("banners/<int:pk>/", views.BannerDetailView.as_view()),
]
