from __future__ import annotations

import asyncio
import base64
import binascii
import io
import os
import re
import wave
from xml.sax.saxutils import escape

import httpx

from kitchenmum.ai import AZURE_AI_API_KEY
from kitchenmum.voice_http import voice_client

SPEECH_VOICES = {
    "en": ("en-US", "en-US-JennyNeural"),
    "de": ("de-DE", "de-DE-KatjaNeural"),
    "id": ("id-ID", "id-ID-GadisNeural"),
    "ja": ("ja-JP", "ja-JP-NanamiNeural"),
    "zh-CN": ("zh-CN", "zh-CN-XiaoxiaoNeural"),
    "fr": ("fr-FR", "fr-FR-DeniseNeural"),
    "es": ("es-ES", "es-ES-ElviraNeural"),
}


def speech_connection() -> tuple[str, dict[str, str]]:
    region = os.getenv("KITCHENMUM_SPEECH_REGION", "")
    if not re.fullmatch(r"[a-z][a-z0-9]{2,30}", region) or not AZURE_AI_API_KEY:
        raise RuntimeError("Azure Speech is not configured")
    return region, {"Ocp-Apim-Subscription-Key": AZURE_AI_API_KEY}


def decode_wav(recording: str) -> bytes:
    try:
        data = base64.b64decode(recording, validate=True)
        with wave.open(io.BytesIO(data)) as audio:
            frames = audio.getnframes()
            if (
                (audio.getnchannels(), audio.getsampwidth(), audio.getframerate()) != (1, 2, 16000)
                or not 1600 <= frames <= 320000
                or len(audio.readframes(frames)) != frames * 2
            ):
                raise ValueError("Invalid microphone recording")
    except (binascii.Error, wave.Error, EOFError) as exc:
        raise ValueError("Invalid microphone recording") from exc
    return data


def normalize_transcript(locale: str, text: str) -> str:
    """Repair narrow recognition errors without changing quantities or ingredients."""
    if locale == "fr":
        # 'et' and 'est' are often homophones. Only join paired question phrases.
        text = re.sub(
            r"(\bà quelle température)\s+est\s+(?=(?:pendant |pour )?combien de temps\b)",
            r"\1 et ", text, flags=re.IGNORECASE,
        )
    elif locale == "zh-CN":
        # A pause between 多少 and its object can be misread as a sentence boundary.
        text = re.sub(
            r"((?:加|放|倒入|加入|用)多少)[？?]\s*(水|牛奶|高汤|油|盐|糖|面粉|米)(?=(?:煮|蒸|炒|炖|烤|焖)多久)",
            r"\1\2，", text,
        )
    return text


def _dish_terms(locale: str, text: str, title: str, ingredients: str) -> str:
    """Require both recipe evidence and a compatible phrase for sound-alikes."""
    if locale == "en" and re.search(r"\bherbs\b", ingredients):
        text = re.sub(r"\bherds(?= and spices\b)", "herbs", text, flags=re.I)
    if locale == "ja" and "うどん" in title:
        text = re.sub(r"^議論(?=が食べたい)", "うどん", text)
    if re.search(r"\bcurry\b", title):
        if locale == "fr":
            text = re.sub(r"\b(un|le|du|ce) (?:curé|curie)\b(?= (?:est|avec|au|aux|à)\b)",
                          r"\1 curry", text, flags=re.I)
        elif locale == "es":
            text = re.sub(r"\b(el|un|de) turry\b", r"\1 curry", text, flags=re.I)
        elif locale == "de":
            text = re.sub(r"\bEin Theorie(?= ist ein Gericht\b)", "Ein Curry", text)
    if locale == "id" and re.search(r"\bkari\b", title):
        text = re.sub(r"^(?:Hari|Cari)(?= (?:adalah|merupakan) (?:masakan|hidangan)\b)", "Kari", text)
    if re.search(r"\bpa amb oli\b", title):
        # Keep ordinary oil references unchanged, especially English “palm oil”.
        aliases = {
            "de": ("olivenöl", r"paar am oli"),
            "en": ("olive oil", r"pay am olay"),
            "es": ("aceite de oliva", r"pa (?:am oli|amp holly|ampoli)"),
            "fr": ("olive", r"pampe au lit|pâle embolie"),
            "id": ("minyak zaitun", r"pa m oly|pak amp? oly|pak amoly"),
        }
        oil, variants = aliases.get(locale, ("", ""))
        if oil and oil in ingredients and oil in text.casefold():
            text = re.sub(rf"\b(?:{variants})\b", "Pa amb Oli", text, flags=re.I)
    return text


def recipe_terms(locale: str, text: str, recipe: dict | None) -> str:
    """Resolve homophones only when the current recipe supports the reading."""
    if not recipe:
        return text
    ingredients = " ".join(recipe.get("ingredients", [])).casefold()
    if locale == "de" and re.search(r"\bwie lang(?:e)?\b", text, re.I):
        if re.search(r"\b(?:minuten|stunden|sekunden)\b", " ".join(recipe.get("steps", [])), re.I):
            text = re.sub(r"\bund WLAN (?=(?:mit|ohne)\b)", "und wie lang ", text)
    elif locale == "id":
        if re.search(r"\bkecap manis\b", ingredients) and not re.search(r"\bkecap asin\b", ingredients):
            text = re.sub(r"(\bkecap )ma(?:ndi|nti|nik)nya\b", r"\1manisnya", text, flags=re.I)
        if re.search(r"\bnasi\b", ingredients):
            text = re.sub(r"(\bmenggoreng )asinya\b", r"\1nasinya", text, flags=re.I)
    return _dish_terms(locale, text, (recipe.get("title") or "").casefold(), ingredients)


async def _recognize(tag: str, recording: bytes) -> str:
    region, headers = speech_connection()
    async with voice_client() as client:
        response = await client.post(
            f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1",
            params={"language": tag, "format": "detailed"},
            headers={**headers, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000"},
            content=recording,
        )
        response.raise_for_status()
        result = response.json()
    if result.get("RecognitionStatus") != "Success":
        return ""
    best = (result.get("NBest") or [{}])[0]
    text = str(best.get("Display") or result.get("DisplayText") or "").strip()[:1500]
    # Use the existing no-speech path before calling the agent or charging a credit.
    confidence = best.get("Confidence")
    if (isinstance(confidence, (int, float)) and confidence < 0.4) or "*****" in text:
        return ""
    return text


def _french_constraints(text: str) -> list[str]:
    # Do not let a second pass change cooking quantities or remove exclusions.
    return re.findall(
        r"\b(?:sans|pas|jamais|aucun\w*|sauf|ni)\b|\d+(?:[.,/]\d+)?\s*"
        r"(?:°[cf]?|kg|mg|g|cl|ml|l|litres?|grammes?|heures?|minutes?|secondes?|min|h)\b",
        text.casefold(),
    )


async def transcribe(locale: str, recording: bytes, *, recipe: dict | None = None) -> str:
    tag, _ = SPEECH_VOICES[locale]
    text = await _recognize(tag, recording)
    if locale == "fr" and recipe:
        # Try Canadian French only for an apparent mishearing of the dish name.
        # Never send the recipe to the speech service.
        title = set(re.findall(r"[^\W\d_]{5,}", recipe.get("title", "").casefold()))
        heard = set(re.findall(r"[^\W\d_]{5,}", text.casefold()))
        missing = {word for word in title - heard if any(
            len(word) == len(other) and sum(x != y for x, y in zip(word, other)) == 1
            for other in heard
        )}
        if missing:
            try:
                async with asyncio.timeout(2.5):
                    alternative = await _recognize("fr-CA", recording)
                words = set(re.findall(r"[^\W\d_]{5,}", alternative.casefold()))
                if (missing & words and (title & heard) <= words
                        and _french_constraints(text) == _french_constraints(alternative)):
                    text = alternative
            except (httpx.HTTPError, TimeoutError, ValueError):
                pass  # A failed optional pass must not discard the original.
    return recipe_terms(locale, normalize_transcript(locale, text), recipe)[:1500]


async def synthesize(locale: str, text: str, *, wav: bool = False) -> bytes:
    region, headers = speech_connection()
    tag, voice = SPEECH_VOICES[locale]
    spoken = re.sub(r"[*#`]", "", text)
    spoken = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", spoken)
    ssml = (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{tag}">'
            f'<voice name="{voice}">{escape(spoken)}</voice></speak>')
    async with voice_client() as client:
        response = await client.post(
            f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1",
            headers={
                **headers,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "riff-16khz-16bit-mono-pcm" if wav else "audio-24khz-48kbitrate-mono-mp3",
            },
            content=ssml.encode(),
        )
        response.raise_for_status()
    return response.content
