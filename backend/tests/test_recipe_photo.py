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
    monkeypatch.setenv("OPENROUTER_PHOTO_API_KEY", "test-only")
    monkeypatch.setattr(ai, "enforce_rate_limit", lambda *_: None)
    monkeypatch.setattr(ai.import_quota, "balance", lambda *_, **__: object())
    settlements = []
    monkeypatch.setattr(ai.import_quota, "settle", lambda _, __, success: settlements.append(success))
    with TestClient(app) as client:
        yield client, settlements


def test_photo_is_normalized_and_metadata_removed():
    url = recipe_photo.normalize_photo(bytearray(png((1800, 96))), "PNG")
    assert url.startswith("data:image/jpeg;base64,")
    with Image.open(BytesIO(b64decode(url.split(",", 1)[1]))) as image:
        assert image.format == "JPEG"
        assert max(image.size) == 1600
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
    assert "Español" in upstream.await_args_list[1].args[3]
    assert upstream.await_args_list[0].args[2] == upstream.await_args_list[1].args[2]
    assert settlements == [True]


@pytest.mark.parametrize("failure", [
    TimeoutError(),
    completion({"title": "Incomplete draft"}, reason="length"),
    completion({"title": "Incomplete draft"}),
])
def test_recipe_provider_failure_releases_photo_credit(photo_client, monkeypatch, failure):
    upstream = AsyncMock(side_effect=[completion(SAFE), failure])
    monkeypatch.setattr(recipe_photo, "photo_completion", upstream)
    client, settlements = photo_client
    response = client.post("/api/v1/ai/recipes/photo",
                           headers={"Content-Type": "image/png"}, content=png())
    assert response.status_code == 503
    assert upstream.await_count == 2
    assert settlements == [False]
