import pytest

from apps.orders.models import Order, OrderTransitionError


def test_kitchen_advances_placed_to_preparing_to_ready(delivery_order):
    delivery_order.advance(Order.Status.PREPARING)
    assert delivery_order.status == Order.Status.PREPARING

    delivery_order.advance(Order.Status.READY)
    assert delivery_order.status == Order.Status.READY


def test_kitchen_cannot_skip_a_status(delivery_order):
    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.READY)
    assert delivery_order.status == Order.Status.PLACED


def test_kitchen_cannot_deliver_a_delivery_order_directly(delivery_order):
    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.advance(Order.Status.READY)
    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.DELIVERED)
    assert delivery_order.status == Order.Status.READY


def test_dine_in_order_goes_through_picked_up_before_delivered(dine_in_order, waiter_user):
    dine_in_order.advance(Order.Status.PREPARING)
    dine_in_order.advance(Order.Status.READY)
    with pytest.raises(OrderTransitionError):
        dine_in_order.advance(Order.Status.DELIVERED)
    assert dine_in_order.status == Order.Status.READY

    dine_in_order.advance(Order.Status.PICKED_UP, staff_user=waiter_user)
    assert dine_in_order.status == Order.Status.PICKED_UP
    assert dine_in_order.picked_up_at is not None
    assert dine_in_order.picked_up_by_id == waiter_user.id

    dine_in_order.advance(Order.Status.DELIVERED, staff_user=waiter_user)
    assert dine_in_order.status == Order.Status.DELIVERED
    assert dine_in_order.delivered_at is not None


def test_courier_cannot_accept_before_kitchen_starts_preparing(delivery_order, courier_user):
    assert delivery_order.status == Order.Status.PLACED
    with pytest.raises(OrderTransitionError):
        delivery_order.accept(courier_user)


def test_courier_accept_assigns_courier_and_sets_accepted(delivery_order, courier_user):
    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    assert delivery_order.status == Order.Status.ACCEPTED
    assert delivery_order.courier_id == courier_user.id
    assert delivery_order.accepted_at is not None


def test_dine_in_order_cannot_be_accepted_by_a_courier(dine_in_order, courier_user):
    with pytest.raises(OrderTransitionError):
        dine_in_order.accept(courier_user)


def test_courier_walks_order_through_on_the_way_to_delivered(delivery_order, courier_user):
    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    delivery_order.advance(Order.Status.ON_THE_WAY, staff_user=courier_user, is_courier=True)
    assert delivery_order.status == Order.Status.ON_THE_WAY

    delivery_order.advance(Order.Status.DELIVERED, staff_user=courier_user, is_courier=True)
    assert delivery_order.status == Order.Status.DELIVERED
    assert delivery_order.delivered_at is not None


def test_a_different_courier_cannot_advance_someone_elses_order(delivery_order, courier_user, restaurant):
    from django.contrib.auth.models import User

    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    other_courier = User.objects.create_user(username="boshqa_kuryer", password="x")
    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.ON_THE_WAY, staff_user=other_courier, is_courier=True)


def test_a_different_courier_cannot_cancel_someone_elses_order(delivery_order, courier_user):
    """Kuryer o'ziga biriktirilmagan buyurtmani bekor qila olmasligi kerak."""
    from django.contrib.auth.models import User

    delivery_order.advance(Order.Status.PREPARING)
    delivery_order.accept(courier_user)
    other_courier = User.objects.create_user(username="boshqa_kuryer2", password="x")
    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.CANCELLED, staff_user=other_courier, is_courier=True)
    delivery_order.refresh_from_db()
    assert delivery_order.status == Order.Status.ACCEPTED


@pytest.mark.parametrize("terminal_status", [Order.Status.DELIVERED, Order.Status.CANCELLED])
def test_a_terminal_order_cannot_be_cancelled_again(delivery_order, terminal_status):
    delivery_order.status = terminal_status
    delivery_order.save()
    with pytest.raises(OrderTransitionError):
        delivery_order.advance(Order.Status.CANCELLED)


def test_placed_order_can_be_cancelled(delivery_order):
    delivery_order.advance(Order.Status.CANCELLED)
    assert delivery_order.status == Order.Status.CANCELLED
    assert delivery_order.cancelled_at is not None


def test_order_id_is_assigned_on_first_save(delivery_order):
    assert delivery_order.order_id == f"QZ-{5000 + delivery_order.pk}"
