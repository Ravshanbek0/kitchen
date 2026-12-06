"""Celery application for Qozon.

Scheduled reports and notifications run here (later phases). Phase 00 ships a
single ``ping`` task used to prove the worker is wired to Redis.
"""

import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

app = Celery("qozon")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()


@app.task(name="core.ping")
def ping() -> str:
    """Trivial health task: returns ``"pong"``."""
    return "pong"
