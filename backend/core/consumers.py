"""WebSocket consumers.

``PingConsumer`` is a connectivity probe used by phase 00 acceptance: it
accepts a connection and echoes back whatever it receives.
"""

from channels.generic.websocket import AsyncJsonWebsocketConsumer


class PingConsumer(AsyncJsonWebsocketConsumer):
    """Echoes every received text frame back to the sender."""

    async def connect(self) -> None:
        await self.accept()

    async def receive(self, text_data: str | None = None, bytes_data=None) -> None:
        # Echo the raw frame so a plain client (sending text) gets it back
        # unchanged; JSON clients round-trip too.
        if text_data is not None:
            await self.send(text_data=text_data)
