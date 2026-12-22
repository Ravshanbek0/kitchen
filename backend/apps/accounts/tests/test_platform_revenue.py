from apps.accounts.serializers import PlatformRestaurantSerializer
from apps.orders.models import Order


def test_revenue_total_excludes_paid_but_cancelled_orders(restaurant):
    """To'langan, lekin keyinchalik bekor qilingan buyurtma platforma daromadiga
    qo'shilib ketmasligi kerak — pul oxir-oqibat ushbu xizmat uchun saqlanib qolmagan."""
    Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP, is_paid=True,
        status=Order.Status.DELIVERED,
        customer_name="Mijoz 1", phone="", items=[], subtotal=10000, total=10000,
    )
    Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP, is_paid=True,
        status=Order.Status.CANCELLED,
        customer_name="Mijoz 2", phone="", items=[], subtotal=5000, total=5000,
    )
    Order.objects.create(
        restaurant=restaurant, order_type=Order.OrderType.PICKUP, is_paid=False,
        status=Order.Status.PLACED,
        customer_name="Mijoz 3", phone="", items=[], subtotal=7000, total=7000,
    )

    data = PlatformRestaurantSerializer(restaurant).data
    assert data["revenueTotal"] == 10000
