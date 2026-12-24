import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, call

import pytest
from fastapi import HTTPException

from kitchenmum import cooking_assistant as cooking


@pytest.mark.parametrize("outcome,status", [
    ("no speech", 422),
    ("provider error", 502),
    ("incomplete", 502),
    ("empty", 502),
    ("answered", 200),
])
def test_cooking_credit_requires_an_answer(monkeypatch, outcome, status):
    monkeypatch.setenv("KITCHENMUM_FOUNDRY_PROJECT_ENDPOINT", "configured")
    monkeypatch.setenv("KITCHENMUM_COOKING_CREDITS_ENABLED", "true")
    monkeypatch.setattr(cooking, "enforce_rate_limit", Mock())
    credits = Mock()
    monkeypatch.setattr(cooking, "cooking_credit", credits)
    answer = "Dünste die Zwiebeln bei mittlerer Hitze." if outcome == "answered" else ""
    provider = AsyncMock(return_value={
        "status": "incomplete" if outcome == "incomplete" else "completed",
        "output": [{
            "type": "message", "role": "assistant",
            "content": [{"type": "output_text", "text": answer}],
        }],
    })
    if outcome == "provider error":
        provider.side_effect = TimeoutError
    monkeypatch.setattr(cooking, "ask_cooking_agent", provider)
    if outcome == "no speech":
        monkeypatch.setattr(cooking, "decode_wav", lambda _: b"recording")
        monkeypatch.setattr(cooking, "transcribe", AsyncMock(return_value=""))
        question = cooking.CookingQuestion(recording="test")
    else:
        question = cooking.CookingQuestion(question="Wie dünste ich Zwiebeln?")
    user = SimpleNamespace(uid="test-account")

    if status == 200:
        assert asyncio.run(cooking.cooking_assistant(question, user)).answer == answer
        assert credits.call_args_list == [call(user), call(user, spend=True)]
    else:
        with pytest.raises(HTTPException) as error:
            asyncio.run(cooking.cooking_assistant(question, user))
        assert error.value.status_code == status
        credits.assert_called_once_with(user)


def test_english_cooking_voice():
    from kitchenmum.cooking_speech import SPEECH_VOICES
    body = cooking.CookingQuestion(question="How do I dice a shallot?", locale="en", speak=True)
    assert SPEECH_VOICES[body.locale] == ("en-US", "en-US-JennyNeural")
    assert cooking.CookingAnswer(answer="Cut into small cubes.", locale=body.locale,
                                 grounded=False, transcript=body.question).locale == "en"
