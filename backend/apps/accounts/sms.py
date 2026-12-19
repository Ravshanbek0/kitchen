"""
SMS yuborish — provayder tanlanishi `.env`dagi SMS_PROVIDER orqali boshqariladi.

Hech narsa sozlanmagan bo'lsa (demo/lokal ishlash), `send_sms` hech qanday SMS
yubormaydi va shunchaki muvaffaqiyatli deb hisoblanadi — OTP kodi javobda
(`devCode`) ko'rsatiladi, buni `views.py` o'zi hal qiladi. Haqiqiy SMS kerak
bo'lsa, `.env`da SMS_PROVIDER=eskiz, ESKIZ_EMAIL va ESKIZ_PASSWORD'ni bering —
boshqa provayder qo'shish uchun shu yerga yangi filial qo'shish kifoya.
"""

from django.conf import settings


class SmsSendError(Exception):
    pass


def is_dev_mode():
    return not settings.SMS_PROVIDER


def send_sms(phone, text):
    """Haqiqiy SMS yuboradi. Faqat SMS_PROVIDER sozlangan bo'lsa chaqiriladi."""
    if settings.SMS_PROVIDER == "eskiz":
        _send_via_eskiz(phone, text)
    else:
        raise SmsSendError(f"Noma'lum SMS_PROVIDER: {settings.SMS_PROVIDER!r}")


def _send_via_eskiz(phone, text):
    import requests

    token_res = requests.post(
        "https://notify.eskiz.uz/api/auth/login",
        data={"email": settings.ESKIZ_EMAIL, "password": settings.ESKIZ_PASSWORD},
        timeout=10,
    )
    token_res.raise_for_status()
    token = token_res.json()["data"]["token"]

    sms_res = requests.post(
        "https://notify.eskiz.uz/api/message/sms/send",
        headers={"Authorization": f"Bearer {token}"},
        data={"mobile_phone": phone.lstrip("+"), "message": text, "from": "4546"},
        timeout=10,
    )
    sms_res.raise_for_status()
