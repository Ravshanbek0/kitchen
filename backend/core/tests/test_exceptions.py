"""DomainError envelope and the DRF exception handler."""

from rest_framework import status

from core.exceptions import DomainError, domain_exception_handler


class OutsideZone(DomainError):
    code = "outside_zone"
    message = "Afsuski, bu manzilga yetkazib bera olmaymiz"
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY


def test_domain_error_to_dict():
    err = OutsideZone(details={"lat": 41.0, "lng": 69.0})
    assert err.to_dict() == {
        "code": "outside_zone",
        "message": "Afsuski, bu manzilga yetkazib bera olmaymiz",
        "details": {"lat": 41.0, "lng": 69.0},
    }


def test_handler_renders_domain_error():
    resp = domain_exception_handler(OutsideZone(), {})
    assert resp is not None
    assert resp.status_code == 422
    assert resp.data["code"] == "outside_zone"
    assert "details" in resp.data
