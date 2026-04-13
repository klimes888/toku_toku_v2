from __future__ import annotations

from datetime import datetime, timezone

import requests


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def build_session() -> requests.Session:
    session = requests.Session()
    session.headers.update(
        {
            "Accept": (
                "text/html,application/xhtml+xml,application/xml;q=0.9,"
                "image/avif,image/webp,*/*;q=0.8"
            ),
            "Accept-Language": "ja,en-US;q=0.9,en;q=0.8,ko;q=0.7",
            "Connection": "keep-alive",
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0 Safari/537.36"
            ),
        }
    )
    return session
