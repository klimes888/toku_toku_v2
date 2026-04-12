from __future__ import annotations

import re
from html import unescape
from typing import List, Optional, Tuple
from urllib.parse import parse_qs, urlencode, urljoin, urlparse, urlunparse

BASE_URL = "https://tabelog.com"
_HREF_RE = re.compile(r'href=["\']([^"\']+)["\']', re.IGNORECASE)
_DETAIL_URL_RE = re.compile(r'data-detail-url=["\']([^"\']+)["\']', re.IGNORECASE)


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
    match = re.search(r"https?://tabelog\.com/[^\"'<> ]+/dtlrvwlst[^\"'<> ]*", store_html)
    if match:
        return _strip_pagination(match.group(0))
    match = re.search(r"/[^\"'<> ]+/dtlrvwlst[^\"'<> ]*", store_html)
    if match:
        return _strip_pagination(urljoin(BASE_URL, match.group(0)))
    links = _collect_review_links(store_html, BASE_URL)
    if links:
        return _strip_pagination(links[0])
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
