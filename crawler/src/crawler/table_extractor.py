from __future__ import annotations

import html as html_lib
import re
from typing import Iterable, Optional

from v2.crawler.tabelog.parser import normalize_tabelog_url

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


def build_table_url(store_url: str) -> Optional[str]:
    if not store_url:
        return None
    return f"{normalize_tabelog_url(store_url)}/table"


def _clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", html_lib.unescape(text or "")).strip()


def _strip_tags(text: str) -> str:
    return _clean_text(re.sub(r"<[^>]+>", " ", text or ""))


def _extract_from_soup(soup: BeautifulSoup, keywords: Iterable[str]) -> Optional[str]:
    for row in soup.select("table tr"):
        header = row.find("th")
        value = row.find("td")
        if not header or not value:
            continue
        header_text = _clean_text(header.get_text(" ", strip=True))
        if any(keyword in header_text for keyword in keywords):
            return _clean_text(value.get_text(" ", strip=True))

    for dl in soup.select("dl"):
        header = dl.find("dt")
        value = dl.find("dd")
        if not header or not value:
            continue
        header_text = _clean_text(header.get_text(" ", strip=True))
        if any(keyword in header_text for keyword in keywords):
            return _clean_text(value.get_text(" ", strip=True))

    return None


def extract_seat_info(table_html: str) -> Optional[str]:
    if not table_html:
        return None

    keywords = ("席数", "座席")

    if BeautifulSoup is not None:
        soup = BeautifulSoup(table_html, "html.parser")
        extracted = _extract_from_soup(soup, keywords)
        if extracted:
            return extracted

    patterns = (
        r"<th[^>]*>\s*(?:席数|座席)[^<]*</th>\s*<td[^>]*>(.*?)</td>",
        r"<dt[^>]*>\s*(?:席数|座席)[^<]*</dt>\s*<dd[^>]*>(.*?)</dd>",
    )
    for pattern in patterns:
        match = re.search(pattern, table_html, re.IGNORECASE | re.DOTALL)
        if match:
            return _strip_tags(match.group(1))

    return None
