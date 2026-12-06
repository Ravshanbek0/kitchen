"""Development settings: run the API locally against dockerised db/redis."""

from config.settings.base import *  # noqa: F401,F403
from config.settings.base import env

DEBUG = env.bool("DJANGO_DEBUG", default=True)

ALLOWED_HOSTS = env.list(
    "DJANGO_ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1", "0.0.0.0", "api"],
)

# Allow the Vite dev servers (customer/courier/pos/admin) to call the API.
CORS_ALLOWED = env.list(
    "DJANGO_CORS_ALLOWED",
    default=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5176",
    ],
)

# drf-spectacular Swagger UI needs schema served in dev.
SPECTACULAR_SETTINGS = {  # noqa: F405
    **SPECTACULAR_SETTINGS,  # noqa: F405
    "SERVE_INCLUDE_SCHEMA": False,
}
