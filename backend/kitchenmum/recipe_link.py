"""Read captions and thumbnail metadata from public posts."""
import asyncio
from base64 import b64encode
from io import BytesIO
import json
import re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

import httpx
from fastapi import HTTPException
from PIL import Image, ImageOps

from kitchenmum.recipe_photo import MEDIA_FORMATS

LINK_ONLY = re.compile(r"https?://\S+\Z", re.IGNORECASE)
INSTAGRAM_HOSTS = {"instagram.com", "www.instagram.com"}
TIKTOK_HOSTS = {"tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"}
INVALID_LINK = "Füge einen öffentlichen Instagram- oder TikTok-Beitragslink ein."
UNREADABLE_POST = "Der Beitragstext ist öffentlich nicht abrufbar. Du kannst den Rezepttext direkt einfügen."
MAX_PAGE_BYTES = 2 * 1024 * 1024
MAX_THUMBNAIL_BYTES = 32 * 1024
THUMBNAIL_PREFIX = "data:image/webp;base64,"
MAX_THUMBNAIL_LENGTH = len(THUMBNAIL_PREFIX) + 4 * ((MAX_THUMBNAIL_BYTES + 2) // 3)
INSTAGRAM_IMAGE_DOMAINS = ("cdninstagram.com", "fbcdn.net")
TIKTOK_IMAGE_DOMAINS = (
    "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "tiktokcdn-us.net",
    "tiktokcdn-eu.net", "tiktokcdn.net", "byteimg.com",
)


def post_image_url(value: str, post: str) -> str:
    try:
        parts = urlsplit(value)
        host = parts.hostname
        domains = INSTAGRAM_IMAGE_DOMAINS if urlsplit(post).hostname in INSTAGRAM_HOSTS else TIKTOK_IMAGE_DOMAINS
        if (len(value) <= 4096 and parts.scheme == "https" and host
                and parts.netloc.lower() == host and re.fullmatch(r"[a-z0-9.-]+", host)
                and any(host == domain or host.endswith("." + domain) for domain in domains)):
            return value
    except ValueError:
        pass
    return ""


def post_url(value: str) -> str:
    try:
        parts = urlsplit(value)
        host = parts.hostname
        if parts.scheme != "https" or parts.netloc.lower() != host or len(value) > 2048:
            raise ValueError
        if host in INSTAGRAM_HOSTS and re.fullmatch(r"/(?:p|reel|reels|tv)/[\w-]+/?", parts.path, re.ASCII):
            path = re.sub(r"^/reels/", "/reel/", parts.path).rstrip("/")
            return f"https://www.instagram.com{path}/"
        if host in TIKTOK_HOSTS:
            if re.fullmatch(r"/@[\w.-]+/(?:video|photo)/[0-9]+/?", parts.path, re.ASCII):
                return f"https://www.tiktok.com{parts.path.rstrip('/')}"
            if host in {"vm.tiktok.com", "vt.tiktok.com"} and re.fullmatch(r"/[A-Za-z0-9]+/?", parts.path):
                return f"https://{host}{parts.path}"
            if re.fullmatch(r"/t/[A-Za-z0-9]+/?", parts.path):
                return f"https://www.tiktok.com{parts.path}"
    except ValueError:
        pass
    raise HTTPException(422, INVALID_LINK)


class PostCaption(HTMLParser):
    def __init__(self):
        super().__init__()
        self.description = ""
        self.images = {}
        self.instagram_image = ""
        self.instagram_caption = []
        self.in_instagram_caption = False
        self.in_instagram_username = False
        self.tiktok_data = []
        self.in_tiktok_data = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "meta" and values.get("property") == "og:description" and not self.description:
            self.description = values.get("content") or ""
        classes = (values.get("class") or "").split()
        image_key = values.get("property") or values.get("name")
        if tag == "meta" and image_key in {"og:image", "og:image:secure_url", "og:image:url", "twitter:image"}:
            if values.get("content"):
                self.images.setdefault(image_key, values["content"])
        if tag == "img" and "EmbeddedMediaImage" in classes and not self.instagram_image:
            self.instagram_image = values.get("src") or ""
        if tag == "div" and "Caption" in classes:
            self.in_instagram_caption = True
        if tag == "div" and "CaptionComments" in classes:
            self.in_instagram_caption = False
        if self.in_instagram_caption and tag == "a" and "CaptionUsername" in classes:
            self.in_instagram_username = True
        if self.in_instagram_caption and tag == "br":
            self.instagram_caption.append("\n")
        if tag == "script":
            self.in_tiktok_data = values.get("id") == "__UNIVERSAL_DATA_FOR_REHYDRATION__"

    def handle_endtag(self, tag):
        if tag == "div":
            self.in_instagram_caption = False
        if tag == "a":
            self.in_instagram_username = False
        if tag == "script":
            self.in_tiktok_data = False

    def handle_data(self, data):
        if self.in_instagram_caption and not self.in_instagram_username:
            self.instagram_caption.append(data)
        if self.in_tiktok_data:
            self.tiktok_data.append(data)

    def tiktok_item(self):
        if self.tiktok_data:
            try:
                data = json.loads("".join(self.tiktok_data))
                item = data["__DEFAULT_SCOPE__"]["webapp.video-detail"]["itemInfo"]["itemStruct"]
                if isinstance(item, dict):
                    return item
            except (KeyError, TypeError, ValueError, RecursionError):
                pass
        return {}

    def thumbnail(self, url: str) -> str:
        candidates = []
        if urlsplit(url).hostname in INSTAGRAM_HOSTS:
            candidates.append(self.instagram_image)
        else:
            item = self.tiktok_item()
            try:
                urls = item["imagePost"]["images"][0]["imageURL"]["urlList"]
                if isinstance(urls, list):
                    candidates.extend(urls)
            except (KeyError, TypeError, IndexError):
                pass
            video = item.get("video")
            if isinstance(video, dict):
                candidates.extend(video.get(key) for key in ("cover", "originCover"))
        candidates.extend(self.images.get(key) for key in ("og:image:secure_url", "og:image", "og:image:url", "twitter:image"))
        for candidate in candidates:
            if isinstance(candidate, str) and (image := post_image_url(candidate.strip(), url)):
                return image
        return ""

    def caption(self, url: str) -> str:
        if urlsplit(url).hostname in INSTAGRAM_HOSTS:
            embedded = "".join(self.instagram_caption).strip()
            if embedded:
                return embedded
            # Instagram may wrap the caption in engagement counts and author metadata.
            match = re.fullmatch(r'[^\n]*? likes?, [^\n]*? comments?[^\n]*?:\s*"(.*)"\.?\s*',
                                 self.description, flags=re.DOTALL)
            return match.group(1) if match else self.description
        description = self.tiktok_item().get("desc")
        if isinstance(description, str) and description.strip():
            return description
        return self.description


async def read_post(url: str) -> tuple[str, str, str]:
    """Follow a bounded number of same-platform post redirects."""
    instagram = urlsplit(url).hostname in INSTAGRAM_HOSTS
    caption = thumbnail = ""
    try:
        async with asyncio.timeout(8), httpx.AsyncClient(
            timeout=httpx.Timeout(5, connect=3),
            follow_redirects=False,
            trust_env=False,
            headers={"Accept": "text/html", "Accept-Encoding": "identity", "Accept-Language": "en"},
        ) as client:
            embedded = instagram
            for _ in range(5):
                client.cookies.clear()
                target = f"{url}embed/captioned/" if embedded else url
                async with client.stream("GET", target) as response:
                    if response.is_redirect and not embedded:
                        location = response.headers.get("location")
                        if not location or len(location) > 2048:
                            break
                        redirected = post_url(urljoin(url, location))
                        if instagram != (urlsplit(redirected).hostname in INSTAGRAM_HOSTS):
                            break
                        url = redirected
                        continue
                    if (response.status_code != 200
                            or response.headers.get("content-type", "").split(";")[0].strip().lower() != "text/html"
                            or response.headers.get("content-encoding", "identity").lower() != "identity"):
                        if embedded:
                            embedded = False
                            continue
                        break
                    if not instagram and not re.search(r"/(?:video|photo)/[0-9]+$", url):
                        break
                    page = bytearray()
                    oversized = False
                    async for chunk in response.aiter_raw(chunk_size=8192):
                        if len(page) + len(chunk) > MAX_PAGE_BYTES:
                            oversized = True
                            break
                        page.extend(chunk)
                    if oversized:
                        # Parsing just the prefix could present an incomplete recipe.
                        if embedded:
                            embedded = False
                            continue
                        break
                    parser = PostCaption()
                    parser.feed(page.decode("utf-8", errors="replace"))
                    parser.close()
                    caption = caption or parser.caption(url).strip()
                    thumbnail = thumbnail or parser.thumbnail(url)
                    if embedded and not (caption and thumbnail):
                        embedded = False
                        continue
                    break
    except (httpx.HTTPError, httpx.InvalidURL, TimeoutError, ValueError, HTTPException):
        pass
    if caption:
        return url, caption[:20_000], thumbnail
    raise HTTPException(422, UNREADABLE_POST)


def encode_thumbnail(raw: bytearray, image_format: str) -> str:
    try:
        with Image.open(BytesIO(raw), formats=[image_format]) as source:
            width, height = source.size
            if min(width, height) < 64 or max(width, height) > 4096 or width * height > 8_000_000:
                return ""
            with ImageOps.exif_transpose(source) as oriented, oriented.convert("RGB") as image:
                for size, quality in ((640, 76), (480, 65), (320, 55)):
                    image.thumbnail((size, size))
                    with BytesIO() as output:
                        image.save(output, format="WEBP", quality=quality)
                        if output.tell() <= MAX_THUMBNAIL_BYTES:
                            return THUMBNAIL_PREFIX + b64encode(output.getvalue()).decode("ascii")
    except (Image.DecompressionBombError, OSError, ValueError, SyntaxError, OverflowError):
        pass
    return ""


async def download_thumbnail(url: str, post: str) -> str:
    if not post_image_url(url, post):
        return ""
    try:
        async with asyncio.timeout(5), httpx.AsyncClient(
            follow_redirects=False, trust_env=False,
            headers={"Accept": "image/webp,image/jpeg,image/png", "Accept-Encoding": "identity"},
        ) as client, client.stream("GET", url) as response:
            media_type = response.headers.get("content-type", "").split(";")[0].strip().lower()
            if (response.status_code != 200 or media_type not in MEDIA_FORMATS
                    or response.headers.get("content-encoding", "identity").lower() != "identity"):
                return ""
            raw = bytearray()
            async for chunk in response.aiter_raw(chunk_size=8192):
                if len(raw) + len(chunk) > MAX_PAGE_BYTES:
                    return ""
                raw.extend(chunk)
            return await asyncio.to_thread(encode_thumbnail, raw, MEDIA_FORMATS[media_type])
    except (httpx.HTTPError, httpx.InvalidURL, TimeoutError, ValueError):
        return ""
