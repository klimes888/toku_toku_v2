from __future__ import annotations

import re
from difflib import SequenceMatcher
from dataclasses import dataclass
import time
from typing import Any, Optional
from urllib.parse import quote

from v2.crawler.google.place import extract_tabelog_hint_url
from v2.crawler.tabelog.menu_extractor import extract_menu_urls, extract_party_detail_urls
from v2.crawler.tabelog.review_extractor import (
    extract_review_detail_urls,
    extract_review_pages,
    extract_review_root,
)
from v2.crawler.tabelog.parser import extract_store_urls, normalize_tabelog_url, pick_best_store_url
from v2.crawler.tabelog.ratings_extractor import build_ratings_url
from v2.crawler.tabelog.table_extractor import build_table_url, extract_seat_info


@dataclass
class TabelogCrawlResult:
    search_url: Optional[str]
    store_url: Optional[str]
    search_html: Optional[str]
    store_html: Optional[str]
    menu_url: Optional[str]
    menu_html: Optional[str]
    menu_party_url: Optional[str]
    menu_party_html: Optional[str]
    menu_drink_url: Optional[str]
    menu_drink_html: Optional[str]
    menu_party_detail_urls: Optional[list[str]]
    menu_party_detail_htmls: Optional[list[str]]
    ratings_url: Optional[str]
    ratings_html: Optional[str]
    table_url: Optional[str]
    table_html: Optional[str]
    seat_info: Optional[str]
    review_url: Optional[str]
    review_htmls: Optional[list[str]]
    review_detail_htmls: Optional[list[str]]


def build_tabelog_search_url(place_name: str, search_hint: Optional[str] = None) -> str:
    keyword = " ".join(part for part in [place_name, search_hint] if part).strip()
    encoded = quote(keyword or "")
    return f"https://tabelog.com/rst/rstsearch?sk={encoded}"


def build_tabelog_search_url_from_keyword(keyword: str) -> str:
    encoded = quote((keyword or "").strip())
    return f"https://tabelog.com/rst/rstsearch?sk={encoded}"


def fetch_html(session: Any, url: str, timeout_sec: int = 25) -> str:
    response = session.get(url, timeout=timeout_sec)
    response.raise_for_status()
    return response.text


def fetch_html_or_none(session: Any, url: str, timeout_sec: int = 25) -> Optional[str]:
    try:
        response = session.get(url, timeout=timeout_sec)
        response.raise_for_status()
        return response.text
    except Exception:  # pylint: disable=broad-except
        return None


def _log(logger, message: str, *args) -> None:
    if logger is None:
        return
    logger.info(message, *args)


def _normalize_name(value: str) -> str:
    return re.sub(r"\s+", "", value or "").lower()


def _normalize_search_keyword(value: str) -> str:
    text = re.sub(r"\s+", " ", value or "").strip()
    text = text.replace("ヶ", "ケ").replace("ヵ", "カ")
    text = text.replace("えぇ", "えー").replace("べぇ", "べえ")
    text = re.sub(r"[・·･•]", " ", text)
    text = re.sub(r"[()（）【】\\[\\]<>「」『』]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _extract_title(html: str) -> str:
    match = re.search(r"<title>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    if not match:
        return ""
    return re.sub(r"\s+", " ", match.group(1)).strip()


def _name_similarity(place_name: str, html: str) -> float:
    target = _normalize_name(place_name)
    title = _normalize_name(_extract_title(html))
    if not target or not title:
        return 0.0
    if target in title:
        return 1.0
    return SequenceMatcher(None, target, title).ratio()


def _pick_best_candidate(
    session: Any, place_name: Optional[str], candidates: list[str]
) -> tuple[Optional[str], Optional[str]]:
    if not candidates:
        return None, None
    if not place_name:
        url = pick_best_store_url(candidates)
        return (url, fetch_html(session, url)) if url else (None, None)

    best_score = -1.0
    best_url: Optional[str] = None
    best_html: Optional[str] = None

    for url in candidates[:5]:
        html = fetch_html(session, url)
        score = _name_similarity(place_name, html)
        if score > best_score:
            best_score = score
            best_url = url
            best_html = html

    if best_url and best_score >= 0.25:
        return best_url, best_html
    return None, None


def crawl_tabelog_for_place(
    session: Any,
    place_name: Optional[str],
    google_place_html: str,
    include_menu: bool,
    menu_options: Optional[dict] = None,
    ratings_options: Optional[dict] = None,
    table_options: Optional[dict] = None,
    search_hint: Optional[str] = None,
    review_options: Optional[dict] = None,
    logger=None,
) -> TabelogCrawlResult:
    if not place_name:
        _log(logger, "[Tabelog] skip: empty place_name")
        return TabelogCrawlResult(
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
        )

    def _try_search(keyword: str) -> tuple[Optional[str], Optional[str], Optional[str]]:
        search_url_local = build_tabelog_search_url_from_keyword(keyword)
        _log(logger, "[Tabelog] search url=%s", search_url_local)
        search_html_local = fetch_html(session, search_url_local)
        candidates_local = extract_store_urls(search_html_local)
        _log(logger, "[Tabelog] search candidates=%s", len(candidates_local))
        fukuoka_candidates_local = [
            u for u in candidates_local if "/fukuoka/" in u or "/A400" in u
        ]
        if fukuoka_candidates_local:
            candidates_local = fukuoka_candidates_local
            _log(logger, "[Tabelog] filtered fukuoka candidates=%s", len(candidates_local))
        store_url_local, store_html_local = _pick_best_candidate(
            session, place_name, candidates_local
        )
        return store_url_local, store_html_local, search_url_local, search_html_local

    # 1) Relaxed keyword: place_name only (no search_hint)
    store_url, store_html, search_url, search_html = _try_search(place_name)
    if not store_url or not store_html:
        # 2) Normalized keyword
        normalized = _normalize_search_keyword(place_name)
        if normalized and normalized != place_name:
            store_url, store_html, search_url, search_html = _try_search(normalized)

    # 3) Fallback to hint URL from Google HTML
    if not store_url or not store_html:
        hint_url = extract_tabelog_hint_url(google_place_html)
        if hint_url:
            store_url = normalize_tabelog_url(hint_url)
            store_html = fetch_html(session, store_url)
            search_url = None
            search_html = None

    if not store_url or not store_html:
        return TabelogCrawlResult(
            search_url,
            None,
            search_html,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
        )

    _log(logger, "[Tabelog] matched store url=%s", store_url)

    return _with_menu_and_reviews(
        session,
        search_url,
        store_url,
        search_html,
        store_html,
        include_menu,
        menu_options,
        ratings_options,
        table_options,
        review_options,
        logger=logger,
    )


def _with_menu_and_reviews(
    session: Any,
    search_url: Optional[str],
    store_url: Optional[str],
    search_html: Optional[str],
    store_html: Optional[str],
    include_menu: bool,
    menu_options: Optional[dict],
    ratings_options: Optional[dict],
    table_options: Optional[dict],
    review_options: Optional[dict],
    logger=None,
) -> TabelogCrawlResult:
    include_menu_details = True
    menu_delay_sec = 0.0
    menu_detail_delay_sec = 0.0
    use_store_url_fallback = True
    max_menu_details = 0
    if isinstance(menu_options, dict):
        include_menu_details = bool(menu_options.get("include_menu_details", True))
        menu_delay_sec = float(menu_options.get("menu_delay_sec", 0.0) or 0.0)
        menu_detail_delay_sec = float(
            menu_options.get("menu_detail_delay_sec", menu_delay_sec) or 0.0
        )
        use_store_url_fallback = bool(menu_options.get("use_store_url_fallback", True))
        max_menu_details = int(
            menu_options.get(
                "max_menu_details",
                menu_options.get("max_menu_items_per_store", 0) or 0,
            )
            or 0
        )

    include_ratings = True
    ratings_delay_sec = 0.0
    if isinstance(ratings_options, dict):
        include_ratings = bool(ratings_options.get("include_ratings", True))
        ratings_delay_sec = float(ratings_options.get("ratings_delay_sec", 0.0) or 0.0)

    include_table = True
    table_delay_sec = 0.0
    if isinstance(table_options, dict):
        include_table = bool(table_options.get("include_table", True))
        table_delay_sec = float(table_options.get("table_delay_sec", 0.0) or 0.0)

    ratings_url: Optional[str] = None
    ratings_html: Optional[str] = None
    if include_ratings and store_url:
        ratings_url = build_ratings_url(store_url)
        if ratings_url:
            _log(logger, "[Tabelog] ratings url=%s", ratings_url)
            if ratings_delay_sec > 0:
                time.sleep(ratings_delay_sec)
            ratings_html = fetch_html_or_none(session, ratings_url)

    table_url: Optional[str] = None
    table_html: Optional[str] = None
    seat_info: Optional[str] = None

    if include_table and store_url:
        table_url = build_table_url(store_url)
        if table_url:
            _log(logger, "[Tabelog] table url=%s", table_url)
            if table_delay_sec > 0:
                time.sleep(table_delay_sec)
            table_html = fetch_html_or_none(session, table_url)
            if table_html:
                seat_info = extract_seat_info(table_html)

    menu_url: Optional[str] = None
    menu_html: Optional[str] = None
    menu_party_url: Optional[str] = None
    menu_party_html: Optional[str] = None
    menu_drink_url: Optional[str] = None
    menu_drink_html: Optional[str] = None
    menu_party_detail_urls: list[str] = []
    menu_party_detail_htmls: list[str] = []

    if include_menu and store_url:
        menu_urls = extract_menu_urls(
            store_html or "",
            store_url if use_store_url_fallback else None,
            use_store_url_fallback=use_store_url_fallback,
        )
        menu_url = menu_urls.get("food")
        menu_party_url = menu_urls.get("party")
        menu_drink_url = menu_urls.get("drink")

        if menu_url:
            _log(logger, "[Tabelog] menu url=%s", menu_url)
            if menu_delay_sec > 0:
                time.sleep(menu_delay_sec)
            menu_html = fetch_html_or_none(session, menu_url)

        if menu_party_url:
            _log(logger, "[Tabelog] menu party url=%s", menu_party_url)
            if menu_delay_sec > 0:
                time.sleep(menu_delay_sec)
            menu_party_html = fetch_html_or_none(session, menu_party_url)

        if menu_drink_url:
            _log(logger, "[Tabelog] menu drink url=%s", menu_drink_url)
            if menu_delay_sec > 0:
                time.sleep(menu_delay_sec)
            menu_drink_html = fetch_html_or_none(session, menu_drink_url)

        if include_menu_details and menu_party_html:
            menu_party_detail_urls = extract_party_detail_urls(
                menu_party_html,
                base_url=menu_party_url,
            )
            if max_menu_details > 0:
                menu_party_detail_urls = menu_party_detail_urls[:max_menu_details]
            for detail_idx, detail_url in enumerate(menu_party_detail_urls, start=1):
                if menu_detail_delay_sec > 0:
                    time.sleep(menu_detail_delay_sec)
                _log(logger, "[Tabelog] menu party detail=%s url=%s", detail_idx, detail_url)
                detail_html = fetch_html_or_none(session, detail_url)
                if not detail_html:
                    continue
                menu_party_detail_htmls.append(detail_html)

    review_url = None
    review_htmls: list[str] = []
    review_detail_htmls: list[str] = []

    include_reviews = True
    include_review_details = False
    max_review_pages = 20
    max_review_details = 0
    review_delay_sec = 0.0
    review_detail_delay_sec = 0.0
    if isinstance(review_options, dict):
        include_reviews = bool(review_options.get("include_reviews", True))
        include_review_details = bool(review_options.get("include_review_details", False))
        max_review_pages = int(review_options.get("max_review_pages", 20) or 0)
        max_review_details = int(review_options.get("max_review_details", 0) or 0)
        review_delay_sec = float(review_options.get("review_delay_sec", 0.0) or 0.0)
        review_detail_delay_sec = float(
            review_options.get("review_detail_delay_sec", review_delay_sec) or 0.0
        )

    if store_html and include_reviews:
        review_url = extract_review_root(store_html)
        if review_url:
            _log(logger, "[Tabelog] review root url=%s", review_url)
        if review_url:
            first_page_html = fetch_html_or_none(session, review_url)
            if first_page_html:
                _log(logger, "[Tabelog] review page=1 fetched")
                review_htmls.append(first_page_html)
                _, page_urls = extract_review_pages(first_page_html, review_root=review_url)
                if max_review_pages > 0:
                    page_urls = page_urls[:max_review_pages]
                for page_idx, page_url in enumerate(page_urls[1:], start=2):
                    if review_delay_sec > 0:
                        time.sleep(review_delay_sec)
                    _log(logger, "[Tabelog] review page=%s url=%s", page_idx, page_url)
                    page_html = fetch_html_or_none(session, page_url)
                    if not page_html:
                        break
                    review_htmls.append(page_html)
            if include_review_details and review_htmls:
                detail_urls: list[str] = []
                seen = set()
                for page_html in review_htmls:
                    for detail_url in extract_review_detail_urls(page_html, base_url=review_url):
                        if detail_url in seen:
                            continue
                        seen.add(detail_url)
                        detail_urls.append(detail_url)
                if max_review_details > 0:
                    detail_urls = detail_urls[:max_review_details]
                for detail_idx, detail_url in enumerate(detail_urls, start=1):
                    if review_detail_delay_sec > 0:
                        time.sleep(review_detail_delay_sec)
                    _log(logger, "[Tabelog] review detail=%s url=%s", detail_idx, detail_url)
                    detail_html = fetch_html_or_none(session, detail_url)
                    if not detail_html:
                        continue
                    review_detail_htmls.append(detail_html)

    if not include_menu or not store_html:
        return TabelogCrawlResult(
            search_url,
            store_url,
            search_html,
            store_html,
            None,
            None,
            menu_party_url,
            menu_party_html,
            menu_drink_url,
            menu_drink_html,
            menu_party_detail_urls or None,
            menu_party_detail_htmls or None,
            ratings_url,
            ratings_html,
            table_url,
            table_html,
            seat_info,
            review_url,
            review_htmls or None,
            review_detail_htmls or None,
        )

    if menu_url and menu_html is None:
        menu_html = fetch_html_or_none(session, menu_url)
    return TabelogCrawlResult(
        search_url,
        store_url,
        search_html,
        store_html,
        menu_url,
        menu_html,
        menu_party_url,
        menu_party_html,
        menu_drink_url,
        menu_drink_html,
        menu_party_detail_urls or None,
        menu_party_detail_htmls or None,
        ratings_url,
        ratings_html,
        table_url,
        table_html,
        seat_info,
        review_url,
        review_htmls or None,
        review_detail_htmls or None,
    )
