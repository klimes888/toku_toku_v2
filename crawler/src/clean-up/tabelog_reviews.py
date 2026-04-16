from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_REVIEW_ID = re.compile(r"/dtlrvwlst/B(\d+)/")
RE_REVIEW_ID_FALLBACK = re.compile(r"review-id-(\d+)")
RE_WHITESPACE = re.compile(r"\s+")


def extract_tabelog_reviews(files: List[Path]) -> Dict[str, Any]:
    review_list_pages = sorted(
        file for file in files if file.name.startswith("reviews_") and file.suffix == ".html"
    )
    review_detail_pages = sorted(
        file for file in files if file.name.startswith("review_details_") and file.suffix == ".html"
    )

    reviews_by_key: Dict[str, Dict[str, Any]] = {}
    order: List[str] = []
    stats = {
        "input_pages": len(review_list_pages) + len(review_detail_pages),
        "list_pages": len(review_list_pages),
        "detail_pages": len(review_detail_pages),
        "from_list": 0,
        "from_detail": 0,
    }

    for file_path in review_list_pages:
        html = _read_html(file_path)
        for review in _extract_review_list_items(html, file_path):
            review_key = review.get("review_id") or f"{file_path.name}#{len(order)}"
            if review_key not in reviews_by_key:
                reviews_by_key[review_key] = review
                order.append(review_key)
                stats["from_list"] += 1
            else:
                _merge_review(reviews_by_key[review_key], review)

    for file_path in review_detail_pages:
        html = _read_html(file_path)
        review = _extract_review_detail(html, file_path)
        if not review:
            continue
        review_key = review.get("review_id") or f"{file_path.name}#detail"
        if review_key not in reviews_by_key:
            reviews_by_key[review_key] = review
            order.append(review_key)
            stats["from_detail"] += 1
        else:
            _merge_review(reviews_by_key[review_key], review)

    items = [reviews_by_key[key] for key in order]
    return {
        "items": items,
        "stats": stats,
        "inputs": {
            "review_list_pages": [str(path) for path in review_list_pages],
            "review_detail_pages": [str(path) for path in review_detail_pages],
        },
    }


def _read_html(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except FileNotFoundError:
        return ""


def _extract_review_list_items(html: str, file_path: Path) -> List[Dict[str, Any]]:
    if not html:
        return []

    if BeautifulSoup is None:
        return []

    soup = BeautifulSoup(html, "html.parser")
    items: List[Dict[str, Any]] = []

    for node in soup.select("div.rvw-item"):
        comment_node = node.select_one(".rvw-item__rvw-comment")
        if comment_node is None:
            continue

        comment = _text_or_none(comment_node)
        if not comment:
            continue

        title_anchor = node.select_one(".rvw-item__title-target")
        title = _text_or_none(title_anchor)

        review_id = _extract_review_id(node)
        detail_url = None
        if title_anchor and title_anchor.get("href"):
            detail_url = _normalize_url(title_anchor.get("href"))

        visit_date = _extract_visit_date(node)
        rating = _extract_rating(node)
        meal_type = _extract_meal_type(node)
        price_range, price_people = _extract_price(node)
        user_name, user_profile = _extract_user(node)

        items.append(
            {
                "review_id": review_id,
                "title": title,
                "comment": comment,
                "comment_truncated": _is_truncated(node, comment),
                "visit_date": visit_date,
                "rating": rating,
                "meal_type": meal_type,
                "price_range": price_range,
                "price_people": price_people,
                "user_name": user_name,
                "user_profile_url": user_profile,
                "detail_url": detail_url,
                "sources": [
                    {
                        "page_type": "review_list",
                        "file_path": str(file_path),
                    }
                ],
            }
        )

    return items


def _extract_review_detail(html: str, file_path: Path) -> Optional[Dict[str, Any]]:
    if not html:
        return None

    review_id = _extract_review_id_from_html(html)
    if BeautifulSoup is None:
        jsonld_review = _extract_review_from_jsonld(html)
        if not jsonld_review:
            return None
        return {
            "review_id": review_id,
            "title": None,
            "comment": _normalize_text(jsonld_review.get("reviewBody")),
            "comment_truncated": False,
            "visit_date": None,
            "rating": _safe_float(jsonld_review.get("reviewRating", {}).get("ratingValue")),
            "meal_type": None,
            "price_range": None,
            "price_people": None,
            "user_name": _normalize_text(
                (jsonld_review.get("author") or {}).get("name")
            ),
            "user_profile_url": None,
            "detail_url": _extract_canonical_url(html),
            "sources": [
                {
                    "page_type": "review_detail",
                    "file_path": str(file_path),
                }
            ],
        }

    soup = BeautifulSoup(html, "html.parser")
    container = soup.select_one(".rvw-item") or soup
    detail_fields = _extract_review_detail_fields(container)
    comment = detail_fields.get("comment") or _text_or_none(
        container.select_one(".rvw-item__rvw-comment")
    )
    visit_date = detail_fields.get("visited_date") or _extract_visit_date(container)
    rating = detail_fields.get("rating") or _extract_rating(container)
    meal_type = _extract_meal_type(container)
    price_range, price_people = _extract_price(container)
    user_name, user_profile = _extract_user(container)
    detail_url = _extract_canonical_url(html)

    jsonld_review = _extract_review_from_jsonld(html)
    if jsonld_review:
        if not comment:
            comment = _normalize_text(jsonld_review.get("reviewBody"))
        if not rating:
            rating = _safe_float(jsonld_review.get("reviewRating", {}).get("ratingValue"))
        if not user_name:
            user_name = _normalize_text((jsonld_review.get("author") or {}).get("name"))

    return {
        "review_id": review_id,
        "title": None,
        "comment": comment,
        "comment_truncated": False,
        "visit_date": visit_date,
        "rating": rating,
        "meal_type": meal_type,
        "price_range": price_range,
        "price_people": price_people,
        "user_name": user_name,
        "user_profile_url": user_profile,
        "detail_url": detail_url,
        "follower": detail_fields.get("follower"),
        "review_count": detail_fields.get("review_count"),
        "average_price": detail_fields.get("average_price"),
        "visited_date": detail_fields.get("visited_date"),
        "visited_count": detail_fields.get("visited_count"),
        "sources": [
            {
                "page_type": "review_detail",
                "file_path": str(file_path),
            }
        ],
    }


def _extract_review_id(node: Any) -> Optional[str]:
    showall = node.select_one(".rvw-showall-trigger")
    if showall and showall.get("data-bookmark-id"):
        return showall.get("data-bookmark-id")

    for link in node.select("a[href]"):
        review_id = _extract_review_id_from_url(link.get("href"))
        if review_id:
            return review_id
    return None


def _extract_review_id_from_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    match = RE_REVIEW_ID.search(url)
    if match:
        return match.group(1)
    return None


def _extract_review_id_from_html(html: str) -> Optional[str]:
    match = RE_REVIEW_ID.search(html)
    if match:
        return match.group(1)
    match = RE_REVIEW_ID_FALLBACK.search(html)
    if match:
        return match.group(1)
    return None


def _extract_canonical_url(html: str) -> Optional[str]:
    if BeautifulSoup is None:
        match = re.search(r'rel="canonical" href="([^"]+)"', html)
        return match.group(1) if match else None
    soup = BeautifulSoup(html, "html.parser")
    node = soup.select_one('link[rel="canonical"]')
    if node and node.get("href"):
        return node.get("href")
    return None


def _extract_review_from_jsonld(html: str) -> Optional[Dict[str, Any]]:
    if BeautifulSoup is None:
        blocks = re.findall(
            r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',
            html,
            flags=re.DOTALL,
        )
        for block in blocks:
            data = _load_json(block)
            review = _find_review_from_json(data)
            if review:
                return review
        return None

    soup = BeautifulSoup(html, "html.parser")
    for script in soup.select('script[type="application/ld+json"]'):
        data = _load_json(script.get_text(strip=True))
        review = _find_review_from_json(data)
        if review:
            return review
    return None


def _find_review_from_json(data: Any) -> Optional[Dict[str, Any]]:
    if not data:
        return None
    if isinstance(data, list):
        for item in data:
            review = _find_review_from_json(item)
            if review:
                return review
        return None
    if not isinstance(data, dict):
        return None
    review = data.get("review")
    if isinstance(review, list) and review:
        return review[0]
    if isinstance(review, dict):
        return review
    return None


def _load_json(raw: str) -> Optional[Any]:
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def _extract_visit_date(node: Any) -> Optional[str]:
    date_node = node.select_one(".rvw-item__date span")
    if date_node:
        return _normalize_text(date_node.get_text(strip=True))
    date_node = node.select_one(".rvw-item__single-date span")
    if date_node:
        return _normalize_text(date_node.get_text(strip=True))
    return None


def _extract_rating(node: Any) -> Optional[float]:
    rating_node = node.select_one(".rvw-item__ratings--val")
    if rating_node:
        return _safe_float(_text_or_none(rating_node))
    rating_node = node.select_one(".c-rating-v3__val")
    if rating_node:
        return _safe_float(_text_or_none(rating_node))
    return None


def _extract_meal_type(node: Any) -> Optional[str]:
    icon = node.select_one("i.c-rating-v3__time")
    if not icon:
        return None
    label = (icon.get("aria-label") or "").strip().lower()
    if label:
        return label
    return None


def _extract_price(node: Any) -> Tuple[Optional[str], Optional[str]]:
    range_node = node.select_one(".rvw-item__payment-amount-delimiter")
    people_node = node.select_one(".rvw-item__payment-amount-people")
    return _text_or_none(range_node), _text_or_none(people_node)


def _extract_user(node: Any) -> Tuple[Optional[str], Optional[str]]:
    name_node = node.select_one(".rvw-item__rvwr-name")
    if name_node is None:
        return None, None
    name = _text_or_none(name_node)
    profile_url = None
    if name_node.get("href"):
        profile_url = _normalize_url(name_node.get("href"))
    return name, profile_url


def _is_truncated(node: Any, comment: str) -> bool:
    if node.select_one(".rvw-showall-trigger"):
        return True
    if comment and comment.endswith("..."):
        return True
    return False


def _merge_review(base: Dict[str, Any], incoming: Dict[str, Any]) -> None:
    if not incoming:
        return

    incoming_is_detail = any(
        source.get("page_type") == "review_detail"
        for source in incoming.get("sources", [])
    )

    base_comment = base.get("comment")
    incoming_comment = incoming.get("comment")
    if incoming_comment:
        if incoming_is_detail or not base_comment or len(incoming_comment) > len(base_comment):
            base["comment"] = incoming_comment
            base["comment_truncated"] = incoming.get("comment_truncated", False)

    for field in (
        "title",
        "visit_date",
        "rating",
        "meal_type",
        "price_range",
        "price_people",
        "user_name",
        "user_profile_url",
        "detail_url",
        "review_id",
    ):
        if not base.get(field) and incoming.get(field):
            base[field] = incoming[field]

    if incoming_is_detail:
        for field in (
            "follower",
            "review_count",
            "average_price",
            "visited_date",
            "visited_count",
            "rating",
            "visit_date",
        ):
            if incoming.get(field) is not None:
                base[field] = incoming[field]

    sources = base.get("sources") or []
    for source in incoming.get("sources", []):
        if source not in sources:
            sources.append(source)
    base["sources"] = sources


def _normalize_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    if url.startswith("http"):
        return url
    return f"https://tabelog.com{url}"


def _normalize_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    text = RE_WHITESPACE.sub(" ", value).strip()
    return text or None


def _text_or_none(node: Any) -> Optional[str]:
    if node is None:
        return None
    if isinstance(node, str):
        return _normalize_text(node)
    return _normalize_text(node.get_text(" ", strip=True))


def _extract_review_detail_fields(node: Any) -> Dict[str, Optional[str]]:
    rating_node = node.select_one(
        ".c-rating-v3__val.c-rating-v3__val--strong.rvw-item__ratings--val"
    )
    follower_node = node.select_one(".rvw-item__folower-num")
    review_count_node = node.select_one(".rvw-item__rvwr-num")
    avg_price_node = node.select_one(".rvw-item__payment-amount-delimiter.u-text-num")
    visited_count_node = node.select_one(".rvw-item__count-num")
    comment_node = node.select_one(
        ".rvw-item__rvw-comment.rvw-item__rvw-comment--custom"
    )

    visited_date = None
    for span in node.select(".rvw-item__single-date > span"):
        text = _text_or_none(span)
        if text and "訪問" in text:
            visited_date = text
            break
    if visited_date is None:
        span = node.select_one(".rvw-item__single-date > span")
        visited_date = _text_or_none(span) if span else None

    return {
        "rating": _text_or_none(rating_node),
        "follower": _text_or_none(follower_node),
        "review_count": _text_or_none(review_count_node),
        "average_price": _text_or_none(avg_price_node),
        "visited_date": visited_date,
        "visited_count": _text_or_none(visited_count_node),
        "comment": _text_or_none(comment_node),
    }


def _safe_float(value: Any) -> Optional[float]:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
