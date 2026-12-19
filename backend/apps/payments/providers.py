"""
To'lov provayderlari — hozircha Click/Payme uchun haqiqiy merchant hisobi yo'q, shuning
uchun bu yerda faqat "ulash nuqtasi" arxitekturasi tayyorlanadi: real kalitlar kelganda
faqat ClickProvider/PaymeProvider ichidagi _call_initiate_api()/_verify_and_apply_webhook()
metodlarini yozib qo'yish kifoya — Order modeliga, checkout oqimiga yoki frontend'larga
hech qanday o'zgartirish kerak bo'lmaydi.

Hech qachon soxta "muvaffaqiyatli to'lov" simulyatsiya qilinmaydi: kalitlar yo'q bo'lsa,
provider aniq xato (PaymentNotConfiguredError) qaytaradi.
"""

from django.conf import settings

from .models import Payment


class PaymentNotConfiguredError(Exception):
    """Provider uchun real merchant hisobi (.env'dagi kalitlar) hali sozlanmagan."""


class PaymentProvider:
    name = None

    def initiate(self, order):
        """To'lovni boshlaydi. {"payment": Payment, "redirect_url": str|None} qaytaradi."""
        raise NotImplementedError

    def handle_webhook(self, payload):
        """Provayderdan kelgan callback'ni tekshiradi va mos Payment yozuvini yangilaydi."""
        raise NotImplementedError


class CashProvider(PaymentProvider):
    """Hozircha haqiqiy ishlaydigan yagona usul — pul kuryerga/kassaga naqd topshiriladi."""

    name = "cash"

    def initiate(self, order):
        payment = Payment.objects.create(
            order=order, provider=self.name, status=Payment.Status.PAID, amount=order.total,
        )
        return {"payment": payment, "redirect_url": None}

    def handle_webhook(self, payload):
        raise PaymentNotConfiguredError("Naqd pul uchun webhook mavjud emas")


class _UnconfiguredGatewayProvider(PaymentProvider):
    """Click/Payme kabi real to'lov tizimlari uchun umumiy skelet.

    Real integratsiya uchun kerak bo'ladigan qadamlar:
      1. .env'ga merchant ID va maxfiy kalitni qo'shish (pastga, .env.example'ga qarang)
      2. _call_initiate_api() ichida provayderning "invoice yaratish" API'siga so'rov yuborish
      3. _verify_and_apply_webhook() ichida provayderning imzosini tekshirib, Payment.status'ni
         "paid"/"failed"ga o'zgartirish
    """

    env_setting_name = None

    def _is_configured(self):
        return bool(getattr(settings, self.env_setting_name, ""))

    def initiate(self, order):
        payment = Payment.objects.create(
            order=order, provider=self.name, status=Payment.Status.PENDING, amount=order.total,
        )
        if not self._is_configured():
            payment.status = Payment.Status.FAILED
            payment.save(update_fields=["status"])
            raise PaymentNotConfiguredError(
                f"{self.name.capitalize()} hali ulanmagan — merchant hisobi va API kalitlari kerak"
            )
        return self._call_initiate_api(order, payment)

    def _call_initiate_api(self, order, payment):
        raise NotImplementedError("Real merchant kalitlari kelganda shu metodni yozing")

    def handle_webhook(self, payload):
        if not self._is_configured():
            raise PaymentNotConfiguredError(f"{self.name.capitalize()} hali ulanmagan")
        return self._verify_and_apply_webhook(payload)

    def _verify_and_apply_webhook(self, payload):
        raise NotImplementedError("Real merchant kalitlari kelganda shu metodni yozing")


class ClickProvider(_UnconfiguredGatewayProvider):
    name = "click"
    env_setting_name = "CLICK_SECRET_KEY"


class PaymeProvider(_UnconfiguredGatewayProvider):
    name = "payme"
    env_setting_name = "PAYME_KEY"


_PROVIDERS = {"cash": CashProvider, "click": ClickProvider, "payme": PaymeProvider}


def get_provider(name):
    cls = _PROVIDERS.get(name)
    if not cls:
        raise ValueError(f"Noma'lum to'lov provayderi: {name!r}")
    return cls()
