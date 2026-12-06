"""Qozon Django project configuration package.

Importing the Celery app here ensures the shared task registry is loaded
whenever Django starts, so ``@shared_task`` decorators work everywhere.
"""

from config.celery import app as celery_app

__all__ = ("celery_app",)
