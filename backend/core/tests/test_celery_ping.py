"""Celery wiring: the `ping` task runs (eagerly in tests)."""

from config.celery import ping


def test_ping_task_returns_pong():
    assert ping.delay().get() == "pong"
