from django.contrib import admin

from .models import Order


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_id", "restaurant", "customer_name", "phone", "order_type", "status", "total", "courier", "created_at")
    list_filter = ("restaurant", "status", "order_type", "payment_method")
    search_fields = ("order_id", "customer_name", "phone")
    readonly_fields = ("order_id", "created_at", "accepted_at", "on_the_way_at", "delivered_at", "cancelled_at")
