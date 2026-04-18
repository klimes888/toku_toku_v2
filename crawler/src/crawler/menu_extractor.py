from __future__ import annotations

import re
from typing import Any, Dict, List, Optional
from urllib.parse import urljoin

from crawler.parser import normalize_tabelog_url

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None

BASE_URL = "https://tabelog.com"
RE_TABELOG_THUMB_SIZE = re.compile(r"/(?:\d+x\d+_(?:square|rect)_)([^/?#]+)")


def _to_abs_url(raw: str, base_url: str) -> str:
    if raw.startswith("http"):
        return raw
    return urljoin(base_url, raw)


def _dedupe(urls: List[str]) -> List[str]:
    seen = set()
    unique: List[str] = []
    for url in urls:
        cleaned = normalize_tabelog_url(url)
        if cleaned in seen:
            continue
        seen.add(cleaned)
        unique.append(cleaned)
    return unique


def _pick_best(urls: List[str]) -> Optional[str]:
    if not urls:
        return None
    return sorted(_dedupe(urls), key=len)[0]


def extract_menu_urls(
    store_html: str,
    store_url: Optional[str] = None,
    use_store_url_fallback: bool = True,
) -> Dict[str, Optional[str]]:
    menu_urls: Dict[str, Optional[str]] = {"party": None, "food": None, "drink": None}

    base_url = store_url or BASE_URL
    html = store_html or ""

    party_candidates: List[str] = []
    drink_candidates: List[str] = []
    food_candidates: List[str] = []

    party_patterns = (
        r"https://tabelog\.com/[^\"'<> ]+/party/?",
        r"/[^\"'<> ]+/party/?",
    )
    drink_patterns = (
        r"https://tabelog\.com/[^\"'<> ]+/dtlmenu/drink/?",
        r"/[^\"'<> ]+/dtlmenu/drink/?",
    )
    food_patterns = (
        r"https://tabelog\.com/[^\"'<> ]+/dtlmenu/[^\"'<> ]*",
        r"/[^\"'<> ]+/dtlmenu/[^\"'<> ]*",
    )

    for pattern in party_patterns:
        for raw in re.findall(pattern, html):
            party_candidates.append(_to_abs_url(raw, base_url))

    for pattern in drink_patterns:
        for raw in re.findall(pattern, html):
            drink_candidates.append(_to_abs_url(raw, base_url))

    for pattern in food_patterns:
        for raw in re.findall(pattern, html):
            food_candidates.append(_to_abs_url(raw, base_url))

    if food_candidates:
        food_candidates = [url for url in food_candidates if "/dtlmenu/drink" not in url]

    menu_urls["party"] = _pick_best(party_candidates)
    menu_urls["food"] = _pick_best(food_candidates)
    menu_urls["drink"] = _pick_best(drink_candidates)

    if use_store_url_fallback and store_url:
        base = normalize_tabelog_url(store_url)
        if not menu_urls["party"]:
            menu_urls["party"] = f"{base}/party"
        if not menu_urls["food"]:
            menu_urls["food"] = f"{base}/dtlmenu"
        if not menu_urls["drink"]:
            menu_urls["drink"] = f"{base}/dtlmenu/drink"

    return menu_urls


def extract_party_detail_urls(
    party_html: str,
    base_url: Optional[str] = None,
) -> List[str]:
    if not party_html:
        return []

    base = base_url or BASE_URL
    patterns = (
        r"https://tabelog\.com/[^\"'<> ]+/party/\d+/?",
        r"/[^\"'<> ]+/party/\d+/?",
    )

    candidates: List[str] = []
    for pattern in patterns:
        for raw in re.findall(pattern, party_html):
            candidates.append(_to_abs_url(raw, base))

    return _dedupe(candidates)


def extract_menu_links(store_html: str) -> List[str]:
    menu_urls = extract_menu_urls(store_html)
    return [url for url in menu_urls.values() if url]


def extract_menu_image_items(
    menu_html: str,
    page_type: str,
) -> List[Dict[str, Any]]:
    if not menu_html:
        return []
    if BeautifulSoup is None:
        return []

    soup = BeautifulSoup(menu_html, "html.parser")
    items: List[Dict[str, Any]] = []

    def _text(node) -> Optional[str]:
        if not node:
            return None
        text = node.get_text(" ", strip=True)
        return text or None

    def _image_url(node) -> Optional[str]:
        if not node:
            return None
        for key in ("src", "data-src", "data-original", "data-lazy-src"):
            value = node.get(key)
            if value:
                return _normalize_menu_image_url(value)
        return None

    def _link_url(node) -> Optional[str]:
        if not node:
            return None
        href = node.get("href")
        if not href:
            return None
        return _normalize_menu_image_url(href)

    def _add_item(menu_name: Optional[str], image_url: Optional[str]) -> None:
        if not image_url:
            return
        items.append(
            {
                "menu_name": menu_name,
                "image_url": image_url,
                "page_type": page_type,
            }
        )

    # Course list page (party)
    for course in soup.select(".rstdtl-course-list"):
        title_node = course.select_one(
            ".rstdtl-course-list__course-title-text, .rstdtl-course-list__course-title"
        )
        link_node = course.select_one(".rstdtl-course-list__img a[href]")
        img_node = course.select_one(".rstdtl-course-list__img img")
        _add_item(_text(title_node), _link_url(link_node) or _image_url(img_node))

    # Course detail page
    course_detail = soup.select_one(".course-dtl")
    if course_detail:
        title_node = course_detail.select_one(".course-dtl__course-title")
        link_node = course_detail.select_one(".course-dtl__img a[href]")
        img_node = course_detail.select_one(".course-dtl__img img")
        _add_item(_text(title_node), _link_url(link_node) or _image_url(img_node))

    # Menu list page (food/drink)
    for entry in soup.select(".rstdtl-menu-lst__contents"):
        title_node = entry.select_one(".rstdtl-menu-lst__menu-title")
        link_node = entry.select_one(".rstdtl-menu-lst__img a[href]")
        img_node = entry.find("img")
        _add_item(_text(title_node), _link_url(link_node) or _image_url(img_node))

    return items


def _normalize_menu_image_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    return RE_TABELOG_THUMB_SIZE.sub(r"/640x640_rect_\1", url, count=1)
