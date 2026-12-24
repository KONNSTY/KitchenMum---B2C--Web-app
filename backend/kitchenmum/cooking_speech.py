from __future__ import annotations

import base64
import binascii
import io
import os
import re
import wave
from xml.sax.saxutils import escape

import httpx

from kitchenmum.ai import AZURE_AI_API_KEY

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


async def transcribe(locale: str, recording: bytes) -> str:
    region, headers = speech_connection()
    tag, _ = SPEECH_VOICES[locale]
    async with httpx.AsyncClient(timeout=12) as client:
        response = await client.post(
            f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1",
            params={"language": tag, "format": "simple"},
            headers={**headers, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000"},
            content=recording,
        )
        response.raise_for_status()
        result = response.json()
    if result.get("RecognitionStatus") != "Success":
        return ""
    return str(result.get("DisplayText") or "").strip()[:1500]


async def synthesize(locale: str, text: str, *, wav: bool = False) -> bytes:
    region, headers = speech_connection()
    tag, voice = SPEECH_VOICES[locale]
    spoken = re.sub(r"[*#`]", "", text)
    spoken = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", spoken)
    ssml = (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{tag}">'
            f'<voice name="{voice}">{escape(spoken)}</voice></speak>')
    async with httpx.AsyncClient(timeout=12) as client:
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
