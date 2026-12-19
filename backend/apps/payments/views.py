from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order

from .providers import PaymentNotConfiguredError, get_provider


class InitiatePaymentView(APIView):
    """POST /api/payments/initiate/ — {"orderId": "QZ-5011", "provider": "click"}

    customerApp hozircha bu endpoint'dan foydalanmaydi — demo checkout o'z holatini
    frontend'da simulyatsiya qilib, buyurtmani to'g'ridan-to'g'ri yaratadi. Bu endpoint
    real Click/Payme ulanganda ishlatiladigan tayyor ulash nuqtasi.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        order_id = request.data.get("orderId")
        provider_name = request.data.get("provider", Order.PaymentMethod.CASH)
        order = Order.objects.filter(order_id=order_id).first()
        if not order:
            return Response({"error": "Buyurtma topilmadi"}, status=status.HTTP_404_NOT_FOUND)
        try:
            provider = get_provider(provider_name)
            result = provider.initiate(order)
        except ValueError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except PaymentNotConfiguredError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_501_NOT_IMPLEMENTED)
        payment = result["payment"]
        return Response(
            {"paymentId": payment.id, "status": payment.status, "redirectUrl": result.get("redirect_url")},
            status=status.HTTP_201_CREATED,
        )


class _WebhookView(APIView):
    """Click/Payme hali ulanmagani uchun hozircha har doim 501 qaytaradi."""

    permission_classes = [AllowAny]
    provider_name = None

    def post(self, request):
        try:
            provider = get_provider(self.provider_name)
            provider.handle_webhook(request.data)
        except PaymentNotConfiguredError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_501_NOT_IMPLEMENTED)
        return Response({"ok": True})


class ClickWebhookView(_WebhookView):
    provider_name = "click"


class PaymeWebhookView(_WebhookView):
    provider_name = "payme"
