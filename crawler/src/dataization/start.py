from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any, Dict, Optional


RE_NON_DIGIT = re.compile(r"[^\d]")
RE_PRICE_RANGE = re.compile(r"(\d[\d,]*)\s*～\s*(\d[\d,]*)")
RE_JA_DATE = re.compile(r"(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日")


def _crawler_root() -> Path:
    return Path(__file__).resolve().parents[2]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Transform extract outputs into stores collection payloads"
    )
    parser.add_argument(
        "--extract-root",
        default=str(_crawler_root() / "outputs" / "extract"),
        help="Extract output root",
    )
    parser.add_argument(
        "--output-root",
        default=str(_crawler_root() / "outputs" / "dataization"),
        help="Dataization output root",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    extract_root = Path(args.extract_root).resolve()
    output_root = Path(args.output_root).resolve()

    if not extract_root.exists():
        return

    output_root.mkdir(parents=True, exist_ok=True)

    for store_dir in sorted(path for path in extract_root.iterdir() if path.is_dir()):
        store_file = store_dir / "store.json"
        if not store_file.exists():
            continue

        payload = _read_json(store_file)
        store = payload.get("store")
        if not isinstance(store, dict):
            continue

        transformed = build_store_payload(store)
        out_dir = output_root / store_dir.name
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "store.payload.json").write_text(
            json.dumps(transformed, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


def build_store_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    fallback_store_id = _as_text(store.get("store_id"))
    slug = f"tabelog-{tabelog_store_id or fallback_store_id or 'store'}"

    description = _as_text(store.get("description")) or ""
    sub_description = _as_text(store.get("sub_description")) or ""
    summary = sub_description or description
    total_rating = _parse_float(
        _deep_get(store, "aggregate_rating", "ratingValue")
    ) or _parse_total_rating(store.get("ratings"))
    price_range = _as_text(store.get("price_range"))
    avg_price = _parse_avg_price(price_range)

    return {
        "slug": slug,
        "name": _localized_text(_as_text(store.get("store_name"))),
        "descript": _localized_text(description),
        "sub_descript": _localized_text(sub_description),
        "search_token": {
            "en": [],
            "ja": [],
            "ko": [],
        },
        "search_text": {
            "en": "",
            "ja": "",
            "ko": "",
        },
        "summary": _localized_text(summary),
        "address": _build_address(store.get("address")),
        "lat": _as_coordinate_text(store.get("latitude")),
        "lng": _as_coordinate_text(store.get("longitude")),
        "price_avg": price_range,
        "avg_price": avg_price,
        "google_place_id": None,
        "tabelog_store_id": tabelog_store_id,
        "thumbnail_url": None,
        "telephone": _as_text(store.get("telephone")),
        "opened_date": _parse_opened_date(_as_text(store.get("opened_date"))),
        "total_rating": total_rating,
        "sns": {
            "instagram": _as_text(store.get("instagram")) or "",
        },
    }


def _localized_text(value: Optional[str]) -> Dict[str, str]:
    return {
        "en": "",
        "ja": value or "",
        "ko": "",
    }


def _build_address(raw: Any) -> Dict[str, Any]:
    address = raw if isinstance(raw, dict) else {}
    return {
        "en": "",
        "ja": {
            "street_address": _as_text(address.get("streetAddress")) or "",
            "address_locality": _as_text(address.get("addressLocality")) or "",
            "address_region": _as_text(address.get("addressRegion")) or "",
            "postal_code": _as_text(address.get("postalCode")) or "",
            "address_country": _as_text(address.get("addressCountry")) or "",
        },
        "ko": "",
    }


def _parse_opened_date(value: Optional[str]) -> Optional[str]:
    if not value:
        return None

    match = RE_JA_DATE.search(value)
    if not match:
        return None

    year, month, day = match.groups()
    return f"{year}-{int(month):02d}-{int(day):02d}"


def _parse_avg_price(value: Optional[str]) -> Optional[int]:
    if not value:
        return None

    match = RE_PRICE_RANGE.search(value.replace("￥", "").replace(",", ""))
    if not match:
        return None

    min_price = int(match.group(1))
    max_price = int(match.group(2))
    return round((min_price + max_price) / 2)


def _parse_total_rating(value: Any) -> Optional[float]:
    if not isinstance(value, list):
        return None

    for item in value:
        if not isinstance(item, dict):
            continue
        if _as_text(item.get("title")) != "総合":
            continue
        return _parse_float(item.get("value"))

    return None


def _parse_float(value: Any) -> Optional[float]:
    if value is None:
        return None
    try:
        return float(str(value))
    except (TypeError, ValueError):
        return None


def _as_coordinate_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value)


def _as_text(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _deep_get(value: Any, *keys: str) -> Any:
    current = value
    for key in keys:
        if not isinstance(current, dict):
            return None
        current = current.get(key)
    return current


def _read_json(path: Path) -> Dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
