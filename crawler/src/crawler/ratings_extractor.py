from __future__ import annotations

from typing import Optional

from v2.crawler.tabelog.parser import normalize_tabelog_url


def build_ratings_url(store_url: str) -> Optional[str]:
    if not store_url:
        return None
    return f"{normalize_tabelog_url(store_url)}/dtlratings"
