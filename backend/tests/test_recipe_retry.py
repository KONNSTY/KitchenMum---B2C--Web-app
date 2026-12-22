from types import SimpleNamespace
import asyncio
import json
from email.utils import formatdate
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi import HTTPException

from kitchenmum import ai, recipe_retry

VALID = {"choices": [{"message": {"content": json.dumps({
    "title": "Risotto", "ingredients": ["160 g Reis"], "steps": ["Rühren."],
})}}]}


@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setattr(ai, "PILOT_ENABLED", True)
    monkeypatch.setattr(ai, "AZURE_AI_CHAT_COMPLETIONS_URL", "https://example.invalid/chat")
    monkeypatch.setattr(ai, "AZURE_AI_API_KEY", "test-secret")
    sleep = AsyncMock()
    monkeypatch.setattr(recipe_retry.asyncio, "sleep", sleep)
    original = httpx.AsyncClient

    def run(*responses):
        calls = []

        def handle(request):
            calls.append(json.loads(request.content))
            result = responses[len(calls) - 1]
            if isinstance(result, Exception):
                raise result
            return result

        monkeypatch.setattr(ai.httpx, "AsyncClient", lambda **_: original(transport=httpx.MockTransport(handle)))
        return calls, sleep, ai.extract_recipe(ai.RecipeExtractionRequest(text="Risotto private-text", language="ja"), SimpleNamespace(uid="test"))

    return run


@pytest.mark.parametrize("first", [
    httpx.Response(status) for status in [408, 429, 500, 502, 503, 504]
] + [
    httpx.ReadTimeout("timeout"), httpx.ConnectError("offline"), httpx.RemoteProtocolError("reset"),
    httpx.Response(200, content=b"truncated"),
    httpx.Response(200, json={"choices": []}),
    httpx.Response(200, json={"choices": [{"message": {"content": ""}}]}),
    httpx.Response(200, json={"choices": [{"finish_reason": "length"}]}),
    httpx.Response(200, json={"choices": [{"message": {"content": "{broken"}}]}),
    httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]}),
])
def test_transient_failure_recovers_once(provider, first, caplog):
    calls, sleep, request = provider(first, httpx.Response(200, json=VALID))
    draft = asyncio.run(request)
    assert draft.category == "Onepot"
    assert len(calls) == 2 and calls[0] == calls[1]
    sleep.assert_awaited_once()
    assert "retry=True" in caplog.text
    assert "private-text" not in caplog.text and "test-secret" not in caplog.text


@pytest.mark.parametrize("result", [
    httpx.Response(status) for status in [400, 401, 403, 404, 413, 422]
] + [
    httpx.Response(429, headers={"Retry-After": "120"}),
    httpx.Response(200, content=b"x" * 131073),
    httpx.Response(200, json={"choices": [{"finish_reason": "content_filter"}]}),
    httpx.Response(200, json={"choices": [{"message": {"refusal": "denied"}}]}),
])
def test_no_retry_for_permanent_errors_or_excessive_wait(provider, result):
    calls, sleep, request = provider(result)
    with pytest.raises(HTTPException) as error:
        asyncio.run(request)
    assert error.value.status_code == 502 and len(calls) == 1
    sleep.assert_not_awaited()


def test_retry_limit_and_server_delay(provider):
    calls, sleep, request = provider(httpx.Response(429, headers={"retry-after-ms": "1750"}), httpx.Response(503))
    with pytest.raises(HTTPException) as error:
        asyncio.run(request)
    assert error.value.status_code == 502 and len(calls) == 2
    sleep.assert_awaited_once_with(1.75)


def test_retry_after_dates_and_seconds(monkeypatch):
    monkeypatch.setattr(recipe_retry.time, "time", lambda: 100)
    assert recipe_retry.retry_after(httpx.Headers({"Retry-After": formatdate(108, usegmt=True)})) == 8
    assert recipe_retry.retry_after(httpx.Headers({"Retry-After": "3"})) == 3
    assert recipe_retry.retry_after(httpx.Headers({"Retry-After": "invalid"})) == 0


def test_cancellation_propagates():
    generate = AsyncMock(side_effect=asyncio.CancelledError())
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(recipe_retry.with_retry(generate, "id"))
    generate.assert_awaited_once()


def test_timeout_recovers(monkeypatch):
    monkeypatch.setattr(recipe_retry, "ATTEMPT_SECONDS", 0.01)
    calls = []

    async def generate():
        calls.append(1)
        if len(calls) == 1:
            await asyncio.Event().wait()
        return "ok"

    assert asyncio.run(recipe_retry.with_retry(generate, "fr")) == "ok"
    assert len(calls) == 2

@pytest.fixture(autouse=True)
def mock_accounting(monkeypatch):
    monkeypatch.setattr(ai.import_quota, "balance", lambda *args, **kwargs: "test")
    monkeypatch.setattr(ai.import_quota, "settle", lambda *args: None)
    monkeypatch.setattr(ai, "enforce_rate_limit", lambda *args: None)
