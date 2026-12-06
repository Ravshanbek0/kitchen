"""Health endpoint contract."""

from unittest import mock

import pytest

pytestmark = pytest.mark.django_db


def test_health_ok(api):
    # Redis isn't running in the default (SQLite/locmem) test env; patch the
    # probe so we assert the full {status, db, redis} contract deterministically.
    with mock.patch("core.views._redis_ok", return_value=True):
        resp = api.get("/api/v1/health/")

    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "db": True, "redis": True}


def test_health_reports_degraded_when_redis_down(api):
    with mock.patch("core.views._redis_ok", return_value=False):
        resp = api.get("/api/v1/health/")

    assert resp.status_code == 503
    body = resp.json()
    assert body["db"] is True
    assert body["redis"] is False
    assert body["status"] == "degraded"
