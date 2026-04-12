from __future__ import annotations

import re
from urllib.parse import urljoin, urlparse, urlunparse


STORE_URL_RE = re.compile(r"https?://tabelog\.com/[a-z]+/A\d+/A\d+/\d+/?")
RELATIVE_STORE_URL_RE = re.compile(r"/[a-z]+/A\d+/A\d+/\d+/?")


def normalize_tabelog_url(url: str | None) -> str | None:
    if not url:
        return None

    absolute_url = urljoin("https://tabelog.com", url.strip())
    parsed = urlparse(absolute_url)

    if not parsed.netloc.endswith("tabelog.com"):
        return None

    path = parsed.path.rstrip("/") + "/"
    return urlunparse((parsed.scheme or "https", parsed.netloc, path, "", "", ""))


def extract_store_urls(html: str) -> list[str]:
    if not html:
        return []

    urls: list[str] = []
    seen: set[str] = set()

    for pattern in (STORE_URL_RE, RELATIVE_STORE_URL_RE):
        for match in pattern.finditer(html):
            normalized = normalize_tabelog_url(match.group(0))
            if not normalized or normalized in seen:
                continue
            seen.add(normalized)
            urls.append(normalized)

    return urls
