"""Bounded retries for a single recipe generation, after authorization and quotas."""
import asyncio
import logging
import random
import time
from collections.abc import Awaitable, Callable
from email.utils import parsedate_to_datetime
from typing import TypeVar

import httpx
from pydantic import ValidationError

logger = logging.getLogger(__name__)
T = TypeVar("T")
ATTEMPT_SECONDS = 33
TOTAL_SECONDS = 70  # Next.js proxy allows 75 seconds.
TRANSIENT_STATUS = {408, 429, 500, 502, 503, 504}


class ModelResponseError(ValueError):
    def __init__(self, code: str, message: str, *, retryable: bool = True):
        super().__init__(message)
        self.code = code
        self.retryable = retryable


def retry_after(headers: httpx.Headers) -> float:
    delays = [0.0]
    for key in ("retry-after-ms", "x-ms-retry-after-ms", "retry-after"):
        value = headers.get(key, "").strip()
        if not value:
            continue
        try:
            if value.isascii() and value.isdigit():
                delays.append(float(value) / (1000 if key.endswith("-ms") else 1))
            elif key == "retry-after":
                delays.append(parsedate_to_datetime(value).timestamp() - time.time())
        except (ValueError, TypeError, OverflowError, OSError):
            continue
    return max(delays)


def failure_kind(exc: Exception) -> tuple[str, bool]:
    if isinstance(exc, ModelResponseError):
        return exc.code, exc.retryable
    if isinstance(exc, httpx.HTTPStatusError):
        status = exc.response.status_code
        return f"http_{status}", status in TRANSIENT_STATUS
    if isinstance(exc, (httpx.NetworkError, httpx.TimeoutException, httpx.RemoteProtocolError, TimeoutError)):
        return type(exc).__name__, True
    if isinstance(exc, ValidationError):
        return "invalid_recipe", True
    return type(exc).__name__, False


async def with_retry(generate: Callable[[], Awaitable[T]], language: str) -> T:
    loop = asyncio.get_running_loop()
    deadline = loop.time() + TOTAL_SECONDS
    for attempt in (1, 2):
        try:
            async with asyncio.timeout_at(min(deadline, loop.time() + ATTEMPT_SECONDS)):
                result = await generate()
            if attempt == 2:
                logger.info("recipe_ai recovered language=%s", language)
            return result
        except (httpx.HTTPError, TimeoutError, ValueError, RecursionError) as exc:
            code, transient = failure_kind(exc)
            delay = random.uniform(0.4, 0.9)
            if isinstance(exc, httpx.HTTPStatusError):
                delay = max(delay, retry_after(exc.response.headers))
            retry = attempt == 1 and transient and loop.time() + delay + 5 < deadline
            # Do not log exception strings, request bodies, credentials or generated text.
            logger.warning("recipe_ai language=%s attempt=%d cause=%s retry=%s",
                           language, attempt, code, retry)
            if not retry:
                raise
            await asyncio.sleep(delay)
    raise AssertionError("unreachable")
