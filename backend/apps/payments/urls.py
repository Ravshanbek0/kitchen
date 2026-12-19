from django.urls import path

from . import views

urlpatterns = [
    path("initiate/", views.InitiatePaymentView.as_view()),
    path("webhook/click/", views.ClickWebhookView.as_view()),
    path("webhook/payme/", views.PaymeWebhookView.as_view()),
]
