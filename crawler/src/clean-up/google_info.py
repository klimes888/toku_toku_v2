from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_RATING = re.compile(r"([0-9]+(?:\\.[0-9]+)?)")


def extract_google_info(files: List[Path]) -> Dict[str, Any]:
    info_html_files = sorted(
        file for file in files if file.name.endswith(".google.info.html")
    )

    info: Dict[str, Any] = {}
    used_file: Optional[Path] = None
    for file_path in info_html_files:
        html = _read_text(file_path)
        payload = extract_google_info_from_html(html)
        if payload:
            info = payload
            used_file = file_path
            break

    return {
        "info": info,
        "stats": {
            "input_pages": len(info_html_files),
            "info_html_files": len(info_html_files),
            "from_html": 1 if info else 0,
        },
        "inputs": {
            "info_html_files": [str(path) for path in info_html_files],
            "used_info_html": str(used_file) if used_file else None,
        },
    }


def extract_google_info_from_html(html: str) -> Dict[str, Any]:
    if not html or BeautifulSoup is None:
        return {}

    soup = BeautifulSoup(html, "html.parser")
    payload: Dict[str, Any] = {}

    name = _text_or_none(soup.select_one("h1"))
    if name:
        payload["name"] = name

    category = _text_or_none(soup.select_one("button[jsaction*='pane.wfvdle18.category']"))
    if category:
        payload["category"] = category

    rating = _extract_rating(soup)
    if rating is not None:
        payload["rating"] = rating

    open_status = _extract_open_status(soup)
    if open_status:
        payload["open_status"] = open_status

    items = _extract_info_items(soup)
    if items:
        payload["items"] = items

    hours = _extract_hours(soup)
    if hours:
        payload["hours"] = hours

    known = _extract_known_fields(items)
    payload.update({k: v for k, v in known.items() if v})

    return payload


def _read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except Exception:  # pylint: disable=broad-except
        return ""


def _extract_rating(soup) -> Optional[float]:
    node = soup.select_one("span[aria-label*='つ星'], span[aria-label*='star']")
    if node:
        label = node.get("aria-label") or ""
        match = RE_RATING.search(label)
        if match:
            try:
                return float(match.group(1))
            except ValueError:
                return None
    return None


def _extract_open_status(soup) -> Optional[str]:
    node = soup.select_one(".ZDu9vd")
    if not node:
        return None
    text = _text_or_none(node)
    return text


def _extract_info_items(soup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    seen = set()
    for node in soup.select("[data-item-id]"):
        item_id = (node.get("data-item-id") or "").strip()
        if not item_id:
            continue
        aria_label = (node.get("aria-label") or "").strip()
        label, value = _split_label_value(aria_label)
        if not value:
            value = _text_or_none(node.select_one(".Io6YTe")) or _text_or_none(node)
        href = node.get("href")
        key = (item_id, value)
        if key in seen:
            continue
        seen.add(key)
        items.append(
            {
                "item_id": item_id,
                "label": label,
                "value": value,
                "href": href,
            }
        )
    return items


def _extract_hours(soup) -> Dict[str, str]:
    hours: Dict[str, str] = {}
    for row in soup.select("table.eK4R0e tr"):
        cols = row.find_all("td")
        if len(cols) < 2:
            continue
        day = _text_or_none(cols[0])
        time = _text_or_none(cols[1])
        if day and time:
            hours[day] = time
    return hours


def _extract_known_fields(items: List[Dict[str, Any]]) -> Dict[str, Optional[str]]:
    address = None
    phone = None
    website = None
    for item in items:
        item_id = item.get("item_id") or ""
        if item_id == "address" and item.get("value"):
            address = item["value"]
        elif item_id.startswith("phone:") and item.get("value"):
            phone = item["value"]
        elif item_id == "authority":
            website = item.get("href") or item.get("value")
    return {
        "address": address,
        "phone": phone,
        "website": website,
    }


def _split_label_value(label: str) -> Tuple[Optional[str], Optional[str]]:
    if not label:
        return None, None
    if "：" in label:
        left, right = label.split("：", 1)
        return left.strip(), right.strip()
    if ":" in label:
        left, right = label.split(":", 1)
        return left.strip(), right.strip()
    return None, label.strip()


def _text_or_none(node) -> Optional[str]:
    if not node:
        return None
    text = re.sub(r"\\s+", " ", node.get_text(" ", strip=True))
    return text or None
