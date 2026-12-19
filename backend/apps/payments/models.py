from django.db import models

from apps.orders.models import Order


class Payment(models.Model):
    """Har bir to'lov urinishining auditga yaroqli yozuvi.

    Order'dagi payment_method/payment_status maydonlari checkout paytida mijoz ilovasi
    tomonidan to'g'ridan-to'g'ri yuboriladi (demo rejimda bu yetarli). Bu model esa haqiqiy
    to'lov provayderi (Click/Payme) ulanganda backend o'zi yozadigan, mijozga ishonmaydigan
    holat yozuvi bo'ladi — webhook orqali tasdiqlanmaguncha "paid" bo'lmaydi.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "Kutilmoqda"
        PAID = "paid", "To'landi"
        FAILED = "failed", "Muvaffaqiyatsiz"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    provider = models.CharField(max_length=20)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    amount = models.PositiveIntegerField(default=0)
    external_id = models.CharField(max_length=120, blank=True, default="")
    raw_webhook = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_id} — {self.provider} ({self.status})"
