"""WebSocket echo consumer (`/ws/ping/`)."""

import pytest
from channels.testing import WebsocketCommunicator

from config.asgi import application


@pytest.mark.asyncio
async def test_ping_echoes_back():
    communicator = WebsocketCommunicator(
        application,
        "/ws/ping/",
        headers=[(b"origin", b"http://localhost")],
    )
    connected, _ = await communicator.connect()
    assert connected

    await communicator.send_to(text_data="salom")
    reply = await communicator.receive_from()
    assert reply == "salom"

    await communicator.disconnect()
