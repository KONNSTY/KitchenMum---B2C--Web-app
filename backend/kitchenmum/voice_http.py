"""Keep Azure connections open across turns for the lifetime of one API worker."""
from contextlib import asynccontextmanager

import httpx

_client: httpx.AsyncClient | None = None


@asynccontextmanager
async def voice_pool():
    global _client
    limits = httpx.Limits(max_connections=40, max_keepalive_connections=12, keepalive_expiry=45)
    async with httpx.AsyncClient(limits=limits, timeout=12) as client:
        _client = client
        try:
            yield
        finally:
            _client = None


@asynccontextmanager
async def voice_client():
    if _client is not None:
        yield _client
    else:
        # Standalone diagnostics run without FastAPI's lifespan.
        async with httpx.AsyncClient(timeout=12) as client:
            yield client
