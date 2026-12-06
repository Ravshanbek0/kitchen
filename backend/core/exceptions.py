"""Domain errors and the standard API error envelope.

Every error response the apps receive looks like::

    {"code": "...", "message": "...", "details": {...}}

``message`` is a user-facing Uzbek string (error codes are catalogued in
docs/SPEC.md §6). Views raise :class:`DomainError` subclasses; the DRF
exception handler below also normalises built-in DRF/validation errors into
the same envelope.
"""

from __future__ import annotations

from typing import Any

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class DomainError(Exception):
    """Base class for business-rule violations.

    Subclasses set :attr:`code`, a default :attr:`message` (Uzbek) and an HTTP
    :attr:`status_code`. ``details`` carries machine-readable context.
    """

    code: str = "error"
    message: str = "Xatolik yuz berdi"
    status_code: int = status.HTTP_400_BAD_REQUEST

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        details: dict[str, Any] | None = None,
        status_code: int | None = None,
    ) -> None:
        self.message = message or self.message
        self.code = code or self.code
        self.details = details or {}
        if status_code is not None:
            self.status_code = status_code
        super().__init__(self.message)

    def to_dict(self) -> dict[str, Any]:
        return {"code": self.code, "message": self.message, "details": self.details}


def domain_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """DRF exception handler producing the ``{code, message, details}`` envelope."""
    if isinstance(exc, DomainError):
        return Response(exc.to_dict(), status=exc.status_code)

    # Let DRF build its standard response, then reshape it.
    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    detail = response.data
    code = "error"
    message = "Xatolik yuz berdi"
    details: dict[str, Any] = {}

    if isinstance(detail, dict):
        # Validation errors: field -> [messages]; surface them under details.
        if "detail" in detail:
            message = str(detail["detail"])
            code = getattr(detail["detail"], "code", code) or code
        else:
            code = "validation_error"
            message = "Ma'lumotlar noto'g'ri"
            details = detail
    elif isinstance(detail, list):
        code = "validation_error"
        message = "Ma'lumotlar noto'g'ri"
        details = {"non_field_errors": detail}
    else:
        message = str(detail)

    response.data = {"code": code, "message": message, "details": details}
    return response
