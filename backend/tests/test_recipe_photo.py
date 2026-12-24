from base64 import b64decode
from io import BytesIO
import json
from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image, PngImagePlugin

from kitchenmum import ai, recipe_photo


def png(size=(96, 96), *, animated=False):
    output = BytesIO()
    metadata = PngImagePlugin.PngInfo()
    metadata.add_text("Comment", "metadata that must be removed")
    image = Image.new("RGB", size, "red")
    image.save(output, format="PNG", pnginfo=metadata, save_all=animated,
               append_images=[Image.new("RGB", size, "blue")] if animated else [])
    return output.getvalue()


def completion(data, reason="stop"):
    return {"choices": [{"finish_reason": reason, "message": {"content": json.dumps(data)}}]}


SAFE = dict(food=True, abusive=False, hateful=False, sexual=False, violent=False,
            personal_data=False, suspicious=False, uncertain=False)


@pytest.fixture
def photo_client(monkeypatch):
    app = FastAPI()
    app.include_router(ai.router)
    app.dependency_overrides[ai.import_user] = lambda: ai.Principal(
        uid="photo-test", email="test@example.com", display_name="Test", email_verified=True
    )
    monkeypatch.setenv("KITCHENMUM_PHOTO_IMPORT_ENABLED", "true")
    monkeypatch.setattr(ai, "PILOT_ENABLED", True)
    monkeypatch.setattr(ai, "AZURE_AI_API_KEY", "test-only")
    monkeypatch.setattr(ai, "AZURE_AI_CHAT_COMPLETIONS_URL", "https://foundry.example/v1/chat/completions")
    monkeypatch.setattr(ai, "AZURE_AI_DEPLOYMENT_NAME", "mistral-large-4-latest")
    monkeypatch.setattr(recipe_photo, "ocr_lines", lambda _: [])
    monkeypatch.setattr(ai, "enforce_rate_limit", lambda *_: None)
    monkeypatch.setattr(ai.import_quota, "balance", lambda *_, **__: object())
    settlements = []
    monkeypatch.setattr(ai.import_quota, "settle", lambda _, __, success: settlements.append(success))
    with TestClient(app) as client:
        yield client, settlements


def test_photo_is_normalized_and_metadata_removed():
    url = recipe_photo.normalize_photo(bytearray(png((2500, 96))), "PNG")
    assert url.startswith("data:image/jpeg;base64,")
    with Image.open(BytesIO(b64decode(url.split(",", 1)[1]))) as image:
        assert image.format == "JPEG"
        assert max(image.size) == 2048
        assert "Comment" not in image.info


@pytest.mark.parametrize(("raw", "mime", "status"), [
    (b"plain text", "image/png", 422),
    (png(), "image/jpeg", 422),
    (png(animated=True), "image/png", 422),
    (png((4097, 96)), "image/png", 413),
    (b"other file", "application/octet-stream", 415),
    ([b"x" * recipe_photo.MAX_UPLOAD_BYTES, b"x"], "image/png", 413),
])
def test_invalid_upload_never_reaches_provider(photo_client, monkeypatch, raw, mime, status):
    upstream = AsyncMock()
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": mime}, content=raw)
    assert response.status_code == status
    upstream.assert_not_awaited()
    assert not settlements


@pytest.mark.parametrize(("verdict", "status"), [
    (completion({**SAFE, "food": False}), 422),
    *((completion({**SAFE, flag: True}), 422) for flag in SAFE if flag != "food"),
    (completion({**SAFE, "violent": "false"}), 503),
    (completion({"food": True}), 503),
    (completion(SAFE, reason="length"), 503),
    (TimeoutError(), 503),
])
def test_no_recipe_generation_without_moderation_approval(photo_client, monkeypatch, verdict, status):
    upstream = AsyncMock(side_effect=[verdict])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == status
    upstream.assert_awaited_once()
    assert settlements == [False]


def test_approved_photo_import_preserves_language_and_sanitizes_draft(photo_client, monkeypatch):
    upstream = AsyncMock(side_effect=[
        completion(SAFE),
        completion({"title": "Pasta", "ingredients": ["Pasta"], "steps": ["Kochen"], "details": []}),
        completion({"title": "Receta", "ingredients": ["Pasta"], "steps": ["Cocinar"],
                    "image": "https://example.com/photo", "sourceUrl": "https://example.com/source"}),
    ])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo?language=es",
                           headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 200
    assert response.json()["image"] == ai.DEFAULT_IMAGE
    assert response.json()["sourceUrl"] == ""
    assert "Español" in upstream.await_args_list[2].args[3]
    assert upstream.await_args_list[0].args[2] == upstream.await_args_list[1].args[2]
    assert upstream.await_args_list[2].args[2] is None
    assert json.loads(upstream.await_args_list[2].kwargs["source_text"])["steps"] == ["Kochen"]
    assert settlements == [True]


@pytest.mark.parametrize("transcription", [
    {"noRecipe": True},
    {"title": "Pasta", "ingredients": [], "steps": ["[unleserlich]"], "details": []},
])
def test_photo_without_recipe_text_is_rejected(photo_client, monkeypatch, transcription):
    upstream = AsyncMock(side_effect=[completion(SAFE), completion(transcription)])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 422
    assert upstream.await_count == 2
    assert settlements == [False]


def test_photo_uncertainties_survive_formatting(photo_client, monkeypatch):
    upstream = AsyncMock(side_effect=[
        completion(SAFE),
        completion({
            "title": "Brot",
            "ingredients": ["[unleserlich] g Mehl", "½ TL Salz"],
            "steps": [],
            "details": ["Backzeit: [unleserlich] Minuten"],
        }),
        completion({
            "title": "Brot",
            "ingredients": ["500 g Mehl", "½ TL Salz"],
            "steps": ["90 Minuten backen"],
            "cookMinutes": 90,
        }),
    ])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 200
    draft = response.json()
    assert draft["ingredients"] == ["[unleserlich] g Mehl", "½ TL Salz"]
    assert draft["steps"] == ["[unleserlich]"]
    assert draft["cookMinutes"] is None
    assert "Backzeit: [unleserlich] Minuten" in draft["warnings"]
    assert settlements == [True]


@pytest.mark.parametrize("formatter_response", [completion({}, reason="length"), TimeoutError()])
def test_photo_keeps_transcription_if_formatter_runs_out_of_budget(photo_client, monkeypatch, formatter_response):
    upstream = AsyncMock(side_effect=[
        completion(SAFE),
        completion({"title": "Brot", "ingredients": ["½ TL Salz", "500 g Mehl"],
                    "steps": ["Zutaten vermengen."], "details": ["Für 4 Portionen"]}),
        formatter_response,
    ])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 200
    draft = response.json()
    assert draft["ingredients"] == ["½ TL Salz", "500 g Mehl"]
    assert draft["steps"] == ["Zutaten vermengen."]
    assert "Für 4 Portionen" in draft["warnings"]
    assert settlements == [True]


def test_photo_flags_model_guessed_quantity_when_lettering_is_readable(photo_client, monkeypatch):
    ingredients = ["500 ml Gemüsebrühe", "200 g Orzo", "½ TL Salz"]
    monkeypatch.setattr(recipe_photo, "ocr_lines", lambda _: [
        [("ml", 96), ("gemusebruhe", 95)],
        [("200", 96), ("g", 94), ("orzo", 96)],
        [("1/2", 93), ("tl", 96), ("salz", 98)],
    ])
    upstream = AsyncMock(side_effect=[
        completion(SAFE),
        completion({"title": "Orzo", "ingredients": ingredients, "steps": ["Kochen"], "details": []}),
        completion({"title": "Orzo", "ingredients": ingredients, "steps": ["Kochen"]}),
    ])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo", headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 200
    draft = response.json()
    assert draft["ingredients"] == ["[unleserlich] ml Gemüsebrühe", "200 g Orzo", "½ TL Salz"]
    assert draft["warnings"]
    assert settlements == [True]
