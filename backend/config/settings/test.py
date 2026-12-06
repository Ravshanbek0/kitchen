"""Test settings: self-contained so the suite runs with no external services.

By default tests use an in-memory SQLite database, an in-memory channel layer
and eager Celery, so ``pytest`` works on a laptop with nothing else running.
CI points ``TEST_DATABASE_URL`` at the Postgres service to exercise the real
engine. See docs/DECISIONS.md.
"""

from config.settings.base import *  # noqa: F401,F403
from config.settings.base import env

DEBUG = False

# SQLite in-memory by default; CI overrides with a Postgres URL.
DATABASES = {
    "default": env.db("TEST_DATABASE_URL", default="sqlite://:memory:"),
}

# No Redis needed for tests.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "qozon-test",
    },
}

CHANNEL_LAYERS = {
    "default": {"BACKEND": "channels.layers.InMemoryChannelLayer"},
}

CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
