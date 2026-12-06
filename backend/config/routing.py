"""WebSocket URL routing. Real order/courier channels arrive in phase 05."""

from django.urls import path

from core.consumers import PingConsumer

websocket_urlpatterns = [
    path("ws/ping/", PingConsumer.as_asgi()),
]
