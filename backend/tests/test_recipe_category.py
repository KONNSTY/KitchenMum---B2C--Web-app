import json

import pytest

from kitchenmum.ai import LANGUAGES, recipe_prompt, validated_draft
from kitchenmum.recipe_category import recipe_category


@pytest.mark.parametrize(("source", "expected"), [
    ("Spinat-Risotto mit Parmesan", "Onepot"),
    ("Dinkelbrot\nAuf dem Backblech backen.", "Brot"),
    ("Apfelkuchen vom Blech", "Kuchen"),
    ("Ofengemüse mit Rosmarin", "Vom Blech"),
    ("Gurkensalat mit Dill", "Sonstige"),
    ("Salade avec du pain", "Sonstige"),
    ("Kartoffeln\nAuf einem Backblech verteilen.", "Vom Blech"),
    ("Pfannkuchen", "Sonstige"),
    ("Sheet-pan chicken", "Vom Blech"),
    ("One-pan pasta", "Onepot"),
    ("https://example.org/brot\n# Zitronenrisotto | Rezept", "Onepot"),
    ("https://example.org/kuchen", "Sonstige"),
    ("Roti gandum", "Brot"),
    ("ほうれん草のリゾット", "Onepot"),
    ("苹果蛋糕", "Kuchen"),
    ("Légumes sur une plaque", "Vom Blech"),
    ("Pan de espelta", "Brot"),
])
def test_source_category(source, expected):
    assert recipe_category(source) == expected


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("source", [
    "Risotto", "Apfelkuchen vom Blech", "Dinkelbrot", "Ofengemüse", "Gurkensalat",
])
def test_category_survives_model_disagreement(language, source):
    expected = recipe_category(source)
    assert f'"category": "{expected}"' in recipe_prompt(language, expected)
    data = {"title": "Demo", "ingredients": ["1 g"], "steps": ["Demo"], "category": "Other"}
    response = {"choices": [{"message": {"content": json.dumps(data)}}]}
    assert validated_draft(response, source).category == expected
