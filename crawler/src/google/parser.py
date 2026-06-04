"""
Parser for Google Maps HTML data
"""
import json
from bs4 import BeautifulSoup
from bs4.element import NavigableString, Tag
from typing import Optional, Dict, Any


def _normalize_attr_value(value: Any) -> Any:
    if isinstance(value, list):
        return [str(item) for item in value]
    return value


def _dom_to_dict(node: Tag) -> Dict[str, Any]:
    children = []
    for child in node.children:
        if isinstance(child, NavigableString):
            text = str(child).strip()
            if text:
                children.append({
                    "type": "text",
                    "text": text,
                })
            continue

        if isinstance(child, Tag):
            children.append(_dom_to_dict(child))

    return {
        "type": "element",
        "tag": node.name,
        "attrs": {
            key: _normalize_attr_value(value)
            for key, value in node.attrs.items()
        },
        "children": children,
    }


def parse_review(html: str) -> Optional[Dict[str, Any]]:
    """
    Parse a single review HTML element into a normalized DOM tree.
    """
    soup = BeautifulSoup(html, "html.parser")
    root = soup.find()
    if not root:
        return None
    return _dom_to_dict(root)


def parse_popular_times(html: str) -> Optional[Dict[str, Any]]:
    """
    Parse popular times HTML section into a normalized DOM tree.
    """
    if not html:
        return None

    soup = BeautifulSoup(html, "html.parser")

    container = soup.select_one(".C7xf8b")
    if not container:
        return None
    return _dom_to_dict(container)


def clean_google_data(raw_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Clean and parse raw Google Maps crawl data
    """
    popular_times = parse_popular_times(raw_data.get("popular_times"))
    closure_notice = raw_data.get("closure_notice")
    if not isinstance(closure_notice, dict):
        closure_notice = None

    cleaned_reviews = []
    for html in raw_data.get("reviews", []):
        parsed = parse_review(html)
        if parsed:
            cleaned_reviews.append(parsed)

    result = {
        "query": raw_data.get("query"),
        "store_ref": raw_data.get("store_ref"),
        "tabelog_store_id": raw_data.get("tabelog_store_id"),
        "url": raw_data.get("url"),
        "place_rating": raw_data.get("place_rating"),
        "place_review_total_count": raw_data.get("place_review_total_count"),
        "image_panel_url": raw_data.get("image_panel_url"),
        "image_urls": raw_data.get("image_urls", []),
        "is_closed": bool(raw_data.get("is_closed")),
        "closure_notice": closure_notice,
        "popular_times": popular_times,
        "reviews": cleaned_reviews,
        "review_count": len(cleaned_reviews),
    }

    return result


def save_cleaned_data(data: Dict[str, Any], output_file: str):
    """
    Save cleaned data to JSON file
    """
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
