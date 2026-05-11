from __future__ import annotations

import re
from html import unescape
from typing import List, Optional, Tuple
from urllib.parse import parse_qs, urlencode, urljoin, urlparse, urlunparse

BASE_URL = "https://tabelog.com"
_HREF_RE = re.compile(r'href=["\']([^"\']+)["\']', re.IGNORECASE)
_DETAIL_URL_RE = re.compile(r'data-detail-url=["\']([^"\']+)["\']', re.IGNORECASE)
_CANONICAL_RE = re.compile(
    r'<link[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']+)["\']',
    re.IGNORECASE,
)
_OG_URL_RE = re.compile(
    r'<meta[^>]*property=["\']og:url["\'][^>]*content=["\']([^"\']+)["\']',
    re.IGNORECASE,
)
_TOP_MAINNAVI_RE = re.compile(
    r'<li[^>]*id=["\']rdnavi-top["\'][^>]*>.*?<a[^>]*href=["\']([^"\']+)["\']',
    re.IGNORECASE | re.DOTALL,
)
_MAINNAVI_REVIEW_RE = re.compile(
    r'<a[^>]*href=["\']([^"\']*?/dtlrvwlst[^"\']*)["\'][^>]*class=["\'][^"\']*\bmainnavi\b[^"\']*["\']'
    r'|<a[^>]*class=["\'][^"\']*\bmainnavi\b[^"\']*["\'][^>]*href=["\']([^"\']*?/dtlrvwlst[^"\']*)["\']',
    re.IGNORECASE,
)


def _find_rel_link(html: str, rel: str) -> Optional[str]:
    pattern1 = re.compile(
        rf'<(?:a|link)[^>]*rel=["\']{re.escape(rel)}["\'][^>]*href=["\']([^"\']+)["\']',
        re.IGNORECASE,
    )
    pattern2 = re.compile(
        rf'<(?:a|link)[^>]*href=["\']([^"\']+)["\'][^>]*rel=["\']{re.escape(rel)}["\']',
        re.IGNORECASE,
    )
    match = pattern1.search(html) or pattern2.search(html)
    if match:
        return match.group(1)
    return None


def _is_review_path(path: str) -> bool:
    return "/dtlrvwlst" in path


def _is_review_detail_path(path: str) -> bool:
    segments = [seg for seg in path.split("/") if seg]
    if "dtlrvwlst" not in segments:
        return False
    idx = segments.index("dtlrvwlst")
    if idx + 1 >= len(segments):
        return False
    next_seg = segments[idx + 1]
    return next_seg.startswith("B") and next_seg[1:].isdigit()


def _extract_page_number(url: str) -> Optional[int]:
    parsed = urlparse(url)
    query = parse_qs(parsed.query)
    if "PG" in query and query["PG"]:
        try:
            return int(query["PG"][0])
        except ValueError:
            return None
    segments = [seg for seg in parsed.path.split("/") if seg]
    if "dtlrvwlst" in segments:
        idx = segments.index("dtlrvwlst")
        for seg in reversed(segments[idx + 1 :]):
            if seg.isdigit():
                try:
                    return int(seg)
                except ValueError:
                    return None
    return None


def _strip_pagination(url: str) -> str:
    parsed = urlparse(url)
    query = parse_qs(parsed.query, keep_blank_values=True)
    if "PG" in query:
        query.pop("PG", None)

    segments = [seg for seg in parsed.path.split("/") if seg]
    if "dtlrvwlst" in segments:
        idx = segments.index("dtlrvwlst")
        for i in range(len(segments) - 1, idx, -1):
            if segments[i].isdigit():
                del segments[i]
                break

    path = "/" + "/".join(segments) if segments else "/"
    path = path.rstrip("/")
    query_str = urlencode(query, doseq=True)
    return urlunparse((parsed.scheme, parsed.netloc, path, "", query_str, ""))


def _collect_review_links(html: str, base_url: str) -> List[str]:
    links: List[str] = []
    for href in _HREF_RE.findall(html):
        abs_url = urljoin(base_url, href)
        parsed = urlparse(abs_url)
        if parsed.netloc.endswith("tabelog.com") and _is_review_path(parsed.path):
            links.append(abs_url)
    return links


def _extract_store_id_from_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    parsed = urlparse(urljoin(BASE_URL, url))
    segments = [seg for seg in parsed.path.split("/") if seg]
    for seg in segments:
        if seg.isdigit() and len(seg) == 8:
            return seg
    return None


def _extract_store_id(store_html: str) -> Optional[str]:
    for pattern in (_CANONICAL_RE, _OG_URL_RE, _TOP_MAINNAVI_RE):
        match = pattern.search(store_html)
        if not match:
            continue
        store_id = _extract_store_id_from_url(match.group(1))
        if store_id:
            return store_id
    return None


def _extract_section_window(html: str, marker: str, window_size: int = 12000) -> Optional[str]:
    idx = html.find(marker)
    if idx < 0:
        return None
    return html[idx : idx + window_size]


def _dedupe_urls(urls: List[str]) -> List[str]:
    seen: set[str] = set()
    deduped: List[str] = []
    for url in urls:
        normalized = _strip_pagination(url)
        if normalized in seen:
            continue
        seen.add(normalized)
        deduped.append(normalized)
    return deduped


def _collect_mainnavi_review_links(html: str, base_url: str) -> List[str]:
    links: List[str] = []
    for href_before_class, href_after_class in _MAINNAVI_REVIEW_RE.findall(html):
        href = href_before_class or href_after_class
        if href:
            links.append(urljoin(base_url, href))
    return links


def _collect_same_store_review_links(
    html: str,
    base_url: str,
    store_id: str,
) -> List[str]:
    links: List[str] = []
    for href in _HREF_RE.findall(html):
        abs_url = urljoin(base_url, href)
        parsed = urlparse(abs_url)
        if not parsed.netloc.endswith("tabelog.com") or not _is_review_path(parsed.path):
            continue
        if _extract_store_id_from_url(abs_url) == store_id:
            links.append(abs_url)
    return _dedupe_urls(links)


def extract_review_detail_urls(review_html: str, base_url: Optional[str] = None) -> List[str]:
    base = base_url or BASE_URL
    seen: set[str] = set()
    results: List[str] = []

    for raw in _DETAIL_URL_RE.findall(review_html):
        href = unescape(raw)
        abs_url = urljoin(base, href)
        parsed = urlparse(abs_url)
        if parsed.netloc.endswith("tabelog.com") and _is_review_detail_path(parsed.path):
            if abs_url not in seen:
                seen.add(abs_url)
                results.append(abs_url)

    for raw in _HREF_RE.findall(review_html):
        href = unescape(raw)
        abs_url = urljoin(base, href)
        parsed = urlparse(abs_url)
        if parsed.netloc.endswith("tabelog.com") and _is_review_detail_path(parsed.path):
            if abs_url not in seen:
                seen.add(abs_url)
                results.append(abs_url)

    return results


def _build_query_pg(base_url: str, page: int) -> str:
    parsed = urlparse(base_url)
    query = parse_qs(parsed.query, keep_blank_values=True)
    if page > 1:
        query["PG"] = [str(page)]
    else:
        query.pop("PG", None)
    query_str = urlencode(query, doseq=True)
    return urlunparse((parsed.scheme, parsed.netloc, parsed.path, "", query_str, ""))


def _build_path_page(base_url: str, page: int) -> str:
    parsed = urlparse(base_url)
    path = parsed.path.rstrip("/")
    if page > 1:
        path = f"{path}/{page}"
    return urlunparse((parsed.scheme, parsed.netloc, path, "", parsed.query, ""))


def _infer_pattern(sample_url: Optional[str]) -> Optional[str]:
    if not sample_url:
        return None
    parsed = urlparse(sample_url)
    query = parse_qs(parsed.query)
    if "PG" in query:
        return "query_pg"
    segments = [seg for seg in parsed.path.split("/") if seg]
    if "dtlrvwlst" in segments:
        idx = segments.index("dtlrvwlst")
        if any(seg.isdigit() for seg in segments[idx + 1 :]):
            return "path_page"
    return None


def extract_review_root(store_html: str) -> Optional[str]:
    store_id = _extract_store_id(store_html)
    if not store_id:
        return None

    # Prefer explicit review-tab anchors for the current store.
    mainnavi_links = _collect_mainnavi_review_links(store_html, BASE_URL)
    for url in _dedupe_urls(mainnavi_links):
        if _extract_store_id_from_url(url) == store_id:
            return url

    # Then inspect the current store's review sections only.
    for marker in ('id="contents-review"', 'id="review"'):
        section_html = _extract_section_window(store_html, marker)
        if not section_html:
            continue
        section_links = _collect_same_store_review_links(section_html, BASE_URL, store_id)
        if section_links:
            return section_links[0]

    return None


def extract_review_pages(review_html: str, review_root: Optional[str] = None) -> Tuple[int, List[str]]:
    base_for_join = review_root or BASE_URL
    next_href = _find_rel_link(review_html, "next")
    last_href = _find_rel_link(review_html, "last")

    next_url = urljoin(base_for_join, next_href) if next_href else None
    last_url = urljoin(base_for_join, last_href) if last_href else None

    links = _collect_review_links(review_html, base_for_join)
    if next_url:
        links.append(next_url)
    if last_url:
        links.append(last_url)

    page_numbers = set()
    for link in links:
        page_num = _extract_page_number(link)
        if page_num:
            page_numbers.add(page_num)

    max_page = _extract_page_number(last_url) if last_url else None
    if not max_page:
        max_page = max(page_numbers) if page_numbers else 1

    sample_url = next_url
    if not sample_url and page_numbers:
        for link in links:
            if _extract_page_number(link) == max_page:
                sample_url = link
                break
    if not sample_url:
        sample_url = review_root

    pattern = _infer_pattern(sample_url)

    page_urls: List[str] = []
    if pattern == "query_pg" and sample_url:
        base_url = _strip_pagination(sample_url)
        for page in range(1, max_page + 1):
            page_urls.append(_build_query_pg(base_url, page))
        return max_page, page_urls

    if pattern == "path_page" and sample_url:
        base_url = _strip_pagination(sample_url)
        for page in range(1, max_page + 1):
            page_urls.append(_build_path_page(base_url, page))
        return max_page, page_urls

    if review_root:
        page_urls.append(_strip_pagination(review_root))
        return max_page, page_urls

    return max_page, page_urls
