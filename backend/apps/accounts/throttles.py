from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle


class OtpRequestThrottle(AnonRateThrottle):
    """So'rov yuborgan IP bo'yicha — turli telefon raqamlariga ketma-ket SMS so'rab,
    Eskiz balansini tugatishning oldini oladi (bitta raqamga cheklov view ichida alohida bor)."""

    scope = "otp_request"


class OtpVerifyThrottle(SimpleRateThrottle):
    """Bitta telefon raqami uchun tasdiqlash kodini necha marta taxmin qilish mumkinligini
    cheklaydi — 4 xonali kodni to'liq sanab chiqishning (brute-force) oldini oladi."""

    scope = "otp_verify"

    def get_cache_key(self, request, view):
        phone = (request.data.get("phone") or "").strip()
        if not phone:
            return None
        return self.cache_format % {"scope": self.scope, "ident": phone}


class StaffLoginThrottle(SimpleRateThrottle):
    """Bitta login (username) uchun urinishlarni cheklaydi — parolni taxmin qilishning oldini oladi."""

    scope = "staff_login"

    def get_cache_key(self, request, view):
        username = (request.data.get("username") or "").strip().lower()
        if not username:
            return None
        return self.cache_format % {"scope": self.scope, "ident": username}
