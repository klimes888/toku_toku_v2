from __future__ import annotations

import re
from typing import List, Optional
from urllib.parse import urljoin, urlparse, urlunparse

BASE_URL = "https://tabelog.com"


def normalize_tabelog_url(url: str) -> str:
    parsed = urlparse(url)
    return urlunparse((parsed.scheme, parsed.netloc, parsed.path.rstrip("/"), "", "", ""))


def extract_store_urls(search_html: str) -> List[str]:
    patterns = (
        r"https://tabelog\.com/[a-z]+/A\d+/A\d+/\d+/?",
        r"/[a-z]+/A\d+/A\d+/\d+/?",
    )

    seen = set()
    urls: List[str] = []

    for pattern in patterns:
        for raw in re.findall(pattern, search_html):
            url = raw if raw.startswith("http") else urljoin(BASE_URL, raw)
            normalized = normalize_tabelog_url(url)
            if normalized in seen:
                continue
            seen.add(normalized)
            urls.append(normalized)

    return urls


def pick_best_store_url(urls: List[str]) -> Optional[str]:
    for url in urls:
        if re.search(r"/\d+$", url.rstrip("/")):
            return url
    return urls[0] if urls else None
