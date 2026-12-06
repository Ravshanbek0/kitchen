"""Core API views: the service health check."""

from __future__ import annotations

import redis
from django.conf import settings
from django.db import connection
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView


def _db_ok() -> bool:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return True
    except Exception:
        return False


def _redis_ok() -> bool:
    try:
        client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=1)
        return bool(client.ping())
    except Exception:
        return False


class HealthView(APIView):
    """Liveness/readiness probe used by Docker healthchecks and monitoring."""

    authentication_classes: list = []
    permission_classes: list = []

    @extend_schema(
        responses=inline_serializer(
            name="Health",
            fields={
                "status": serializers.CharField(),
                "db": serializers.BooleanField(),
                "redis": serializers.BooleanField(),
            },
        ),
    )
    def get(self, request: Request) -> Response:
        db = _db_ok()
        cache = _redis_ok()
        ok = db and cache
        return Response(
            {"status": "ok" if ok else "degraded", "db": db, "redis": cache},
            status=status.HTTP_200_OK if ok else status.HTTP_503_SERVICE_UNAVAILABLE,
        )
