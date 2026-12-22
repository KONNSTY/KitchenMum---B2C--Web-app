"""Classify the original recipe, independently of generated text and locale."""
import re
import unicodedata
from typing import Literal

Category = Literal["Brot", "Kuchen", "Onepot", "Vom Blech", "Sonstige"]

# Dish names take precedence over cooking equipment. A cake baked on a
# tray is still a cake. Bread in the ingredient list is not a dish name.
_CAKE = re.compile(
    r"\b(?:[\w-]*(?:kuchen|torte|cake)|muffins?|brownies?|gâteau\w*|tarte|"
    r"pastel(?:es)?|bizcocho|tarta|kue|bolu)\b|ケーキ|マフィン|蛋糕"
)
_BREAD = re.compile(
    r"\b(?:[\w-]*(?:brot|brötchen|bread)|baguettes?|focaccia|ciabatta|"
    r"pains?|(?<!sheet )(?<!sheet-)(?<!one )(?<!one-)pan(?:es)?|roti)\b|食パン|パン(?:$|の作り方)|面包"
)
_TRAY = re.compile(
    r"\b(?:[\w-]*blech|blechgericht|ofengemüse|sheet[ -]?pan|tray[ -]?bake|"
    r"sur (?:une |la )?plaque|en (?:una |la )?bandeja|di loyang)\b|天板|烤盘"
)
_POT = re.compile(
    r"\b(?:one[ -]?(?:pot|pan)|[\w-]*risotto|[\w-]*eintopf|satu panci|"
    r"en (?:una sola |una )olla|dans une seule casserole|tout-en-un)\b|"
    r"ひと鍋|リゾット|一锅|意大利烩饭"
)


def recipe_category(source: str) -> Category:
    text = unicodedata.normalize("NFKC", source).casefold()
    text = re.sub(r"https?://\S+", "", text)
    lines = [line.strip(" #*:.\t") for line in text.splitlines() if line.strip(" #*:.\t")]
    if not lines:
        return "Sonstige"
    title = lines[0].split(" | ", 1)[0]
    if re.search(r"\b(?:[\w-]*salat|salad|salade|ensalada|pfannkuchen|pancakes?)\b|サラダ|沙拉", title):
        return "Sonstige"
    if _CAKE.search(title):
        return "Kuchen"
    if _BREAD.search(title):
        return "Brot"
    if _TRAY.search(title):
        return "Vom Blech"
    if _POT.search(title) or re.search(r"\b[\w-]*pfanne\b", title):
        return "Onepot"
    # Allow a generic title followed by explicit preparation instructions.
    # A mere mention of a pot (e.g. for melting butter) isn't enough.
    if _TRAY.search(text):
        return "Vom Blech"
    if _POT.search(text):
        return "Onepot"
    return "Sonstige"
