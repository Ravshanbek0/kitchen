"""Pytest configuration shared across the backend test suite."""

import pytest
from rest_framework.test import APIClient


@pytest.fixture
def api() -> APIClient:
    """A DRF test client that returns parsed JSON."""
    return APIClient()
