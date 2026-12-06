"""Shared model building blocks.

Every business table inherits :class:`BaseModel`, giving it a UUIDv7 primary
key (time-ordered, index-friendly) plus created/updated timestamps. UUIDv7
comes from the ``uuid6`` package — see docs/DECISIONS.md.
"""

import uuid

from django.db import models
from uuid6 import uuid7


def uuid7_pk() -> uuid.UUID:
    """Callable default so each row gets a fresh time-ordered UUIDv7."""
    return uuid7()


class BaseModel(models.Model):
    """Abstract base: UUIDv7 ``id`` + ``created_at`` / ``updated_at``."""

    id = models.UUIDField(primary_key=True, default=uuid7_pk, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
        ordering = ["-created_at"]
