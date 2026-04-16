from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_RATING = re.compile(r"([0-9]+(?:\\.[0-9]+)?)")


def extract_google_reviews(files: List[Path]) -> Dict[str, Any]:
    review_json_files = sorted(
        file for file in files if file.name.endswith(".google.reviews.json")
    )
    review_html_files = sorted(
        file for file in files if file.name.endswith(".google.reviews.html")
    )

    items: List[Dict[str, Any]] = []
    seen = set()
    from_json = 0
    from_html = 0

    for file_path in review_json_files:
        payload = _read_json(file_path)
        for review in payload.get("reviews", []) if isinstance(payload, dict) else []:
            normalized = _normalize_review(review)
            key = _review_key(normalized)
            if key in seen:
                continue
            seen.add(key)
            normalized["sources"] = [
                {"page_type": "review_json", "file_path": str(file_path)}
            ]
            items.append(normalized)
            from_json += 1

    if not items and review_html_files:
        for file_path in review_html_files:
            html = _read_text(file_path)
            for review in _extract_reviews_from_html(html):
                key = _review_key(review)
                if key in seen:
                    continue
                seen.add(key)
                review["sources"] = [
                    {"page_type": "review_html", "file_path": str(file_path)}
                ]
                items.append(review)
                from_html += 1

    return {
        "items": items,
        "stats": {
            "input_pages": len(review_json_files) + len(review_html_files),
            "review_json_files": len(review_json_files),
            "review_html_files": len(review_html_files),
            "from_json": from_json,
            "from_html": from_html,
        },
        "inputs": {
            "review_json_files": [str(path) for path in review_json_files],
            "review_html_files": [str(path) for path in review_html_files],
        },
    }


def _read_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:  # pylint: disable=broad-except
        return {}


def _read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except Exception:  # pylint: disable=broad-except
        return ""


def _normalize_review(review: Dict[str, Any]) -> Dict[str, Any]:
    rating_label = review.get("rating_label")
    rating_value = _extract_rating_value(rating_label)
    return {
        "review_id": review.get("review_id"),
        "author": review.get("author"),
        "time": review.get("time"),
        "rating_label": rating_label,
        "rating_value": rating_value,
        "text": review.get("text"),
    }


def _extract_rating_value(label: Optional[str]) -> Optional[float]:
    if not label:
        return None
    match = RE_RATING.search(label)
    if not match:
        return None
    try:
        return float(match.group(1))
    except ValueError:
        return None


def _extract_reviews_from_html(html: str) -> List[Dict[str, Any]]:
    if not html or BeautifulSoup is None:
        return []
    soup = BeautifulSoup(html, "html.parser")
    items: List[Dict[str, Any]] = []
    for card in soup.select(
        "div.gws-localreviews__google-review, "
        "div.jftiEf, "
        "div[data-review-id], "
        "div[role='article']"
    ):
        review_id = card.get("data-review-id")
        if not review_id:
            node = card.select_one("[data-review-id]")
            if node:
                review_id = node.get("data-review-id")
        author = _text_or_none(
            card.select_one(".d4r55, .TSUbDb, .fCEvvc, .review-author, .A503be")
        )
        time = _text_or_none(card.select_one(".rsqaWe, .dehysf, .p2TkOb, .review-date, .sKZNKf"))
        rating_label = None
        rating_node = card.select_one(
            "span.kvMYJc[aria-label], "
            "span[aria-label*='星'], "
            "span[aria-label*='star'], "
            "span[role='img'][aria-label*='star'], "
            "span[role='img'][aria-label*='星']"
        )
        if rating_node:
            rating_label = rating_node.get("aria-label")
        if not rating_label:
            rating_label = _text_or_none(
                card.select_one("span.Fam1ne, span.review-stars, span.gws-localreviews__star-rating")
            )
        text = _text_or_none(
            card.select_one(
                ".wiI7pd, .MyEned, .Jtu6Td, .review-full-text, "
                ".review-snippet, .review-text, .ODSEW-ShBeI-text, .VNWZdf"
            )
        )
        if not any([review_id, author, time, text]):
            continue
        items.append(
            {
                "review_id": review_id,
                "author": author,
                "time": time,
                "rating_label": rating_label,
                "rating_value": _extract_rating_value(rating_label),
                "text": text,
            }
        )
    return items


def _text_or_none(node) -> Optional[str]:
    if not node:
        return None
    text = re.sub(r"\\s+", " ", node.get_text(" ", strip=True))
    return text or None


def _review_key(review: Dict[str, Any]) -> str:
    if review.get("review_id"):
        return f"id:{review['review_id']}"
    author = review.get("author") or ""
    time = review.get("time") or ""
    text = review.get("text") or ""
    return f"key:{author}|{time}|{text[:80]}"
