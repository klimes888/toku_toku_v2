from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple


RE_NON_DIGIT = re.compile(r"[^\d]")
RE_PRICE_RANGE = re.compile(r"(\d[\d,]*)\s*～\s*(\d[\d,]*)")
RE_PRICE_UNDER = re.compile(r"～\s*￥?\s*(\d[\d,]*)")
RE_PRICE_FROM = re.compile(r"￥?\s*(\d[\d,]*)\s*～$")
RE_JA_DATE = re.compile(r"(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日")
RE_PAREN_CONTENT = re.compile(r"^[\(（](.*)[\)）]$")
RE_TIME_RANGE = re.compile(r"^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$")
RE_LAST_ORDER_SINGLE = re.compile(r"L\.O\.\s*(\d{2}:\d{2})")
RE_LAST_ORDER_FOOD = re.compile(r"料理\s*(\d{2}:\d{2})")
RE_LAST_ORDER_DRINK = re.compile(r"ドリンク\s*(\d{2}:\d{2})")

PAYMENT_TYPE_MAP = {
    "カード": ("card", "カード"),
    "電子マネー": ("emoney", "電子マネー"),
    "QRコード決済": ("qr", "QRコード決済"),
}

PAYMENT_VALUE_NORMALIZERS = {
    "交通系電子マネー（Suicaなど）": "交通系電子マネー",
    "Master": "Mastercard",
}

RATING_TYPE_MAP = {
    "総合": "total",
    "料理・味": "food",
    "サービス": "sevice",
    "雰囲気": "mood",
    "酒・ドリンク": "drink",
    "コストパフォーマンス": "cost_performance",
}

DAY_OF_WEEK_MAP = {
    "日": "0",
    "月": "1",
    "火": "2",
    "水": "3",
    "木": "4",
    "金": "5",
    "土": "6",
    "祝日": "7",
    "祝前日": "8",
    "祝後日": "9",
}

DEFAULT_WEEKDAY_VALUES = ["0", "1", "2", "3", "4", "5", "6"]
BASE_DATE = datetime(1970, 1, 1, 0, 0, 0)
DINNER_BUDGET_BUCKET_COUNT = 17
PRICE_RANGE_COLLAPSE_MIN = 15000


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
        payments = build_payments_payload(store)
        opening_hours = build_store_opening_hours_payload(store)
        store_price_range = build_store_price_range_payload(store)
        ratings = build_ratings_payload(store)
        out_dir = output_root / store_dir.name
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "store.payload.json").write_text(
            json.dumps(transformed, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "payments.payload.json").write_text(
            json.dumps(payments, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "store_opening_hours.payload.json").write_text(
            json.dumps(opening_hours, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "store_price_range.payload.json").write_text(
            json.dumps(store_price_range, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "ratings.payload.json").write_text(
            json.dumps(ratings, ensure_ascii=False, indent=2),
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


def build_payments_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    payment_methods = store.get("payment_methods")
    items = (
        payment_methods
        if isinstance(payment_methods, list)
        else []
    )

    payments: List[Dict[str, Any]] = []
    seen: set[Tuple[str, str]] = set()
    current_payment_type: Optional[str] = None
    current_description: Optional[str] = None

    for raw_item in items:
        item = _as_text(raw_item)
        if not item:
            continue

        header = _parse_payment_header(item)
        if header is not None:
            payment_type, description, supported = header
            current_payment_type = payment_type if supported else None
            current_description = description if supported else None
            continue

        detail_values = _parse_payment_detail_values(item)
        if not current_payment_type or not detail_values:
            continue

        for value in detail_values:
            key = (current_payment_type, value)
            if key in seen:
                continue

            seen.add(key)
            payments.append(
                {
                    "type": current_payment_type,
                    "descript": current_description,
                    "value": value,
                    "store_ref": {
                        "store_id": store_id,
                        "tabelog_store_id": tabelog_store_id,
                    },
                }
            )

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "payments": payments,
    }


def build_store_opening_hours_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    opening_hours = store.get("opening_hours")
    items = opening_hours if isinstance(opening_hours, list) else []

    rows: List[Dict[str, Any]] = []

    for item in items:
        if not isinstance(item, dict):
            continue

        day_of_weeks = _expand_day_of_weeks(item.get("date"))
        values = item.get("value") if isinstance(item.get("value"), list) else []

        for value in values:
            if not isinstance(value, dict):
                continue

            row = _build_opening_hour_row(value)
            for day_of_week in day_of_weeks:
                rows.append(
                    {
                        "day_of_week": day_of_week,
                        **row,
                        "store_ref": {
                            "store_id": store_id,
                            "tabelog_store_id": tabelog_store_id,
                        },
                    }
                )

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "store_opening_hours": rows,
    }


def build_store_price_range_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    budget_distribution = store.get("budget_distribution")
    items = budget_distribution if isinstance(budget_distribution, list) else []
    dinner_items = _select_dinner_budget_distribution(items)
    store_price_range = _build_store_price_range_rows(dinner_items)

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "store_price_range": store_price_range,
    }


def build_ratings_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    raw_ratings = store.get("ratings")
    items = raw_ratings if isinstance(raw_ratings, list) else []
    ratings: List[Dict[str, Any]] = []

    for item in items:
        if not isinstance(item, dict):
            continue

        rating_type = RATING_TYPE_MAP.get(_as_text(item.get("title")) or "")
        rating_value = _parse_float(item.get("value"))
        if not rating_type or rating_value is None:
            continue

        ratings.append(
            {
                "type": rating_type,
                "ratings": rating_value,
                "section": "average",
                "store_ref": {
                    "store_id": store_id,
                    "tabelog_store_id": tabelog_store_id,
                },
            }
        )

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "ratings": ratings,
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


def _parse_payment_header(value: str) -> Optional[Tuple[str, str, bool]]:
    for label, (payment_type, description) in PAYMENT_TYPE_MAP.items():
        if value == f"{label}可":
            return payment_type, description, True
        if value == f"{label}不可":
            return payment_type, description, False
    return None


def _parse_payment_detail_values(value: str) -> List[str]:
    match = RE_PAREN_CONTENT.match(value)
    if not match:
        return []

    inner = match.group(1).strip()
    if not inner:
        return []

    items = []
    for token in inner.split("、"):
        normalized = _normalize_payment_value(token)
        if normalized:
            items.append(normalized)
    return items


def _normalize_payment_value(value: str) -> Optional[str]:
    normalized = _as_text(value)
    if not normalized:
        return None
    return PAYMENT_VALUE_NORMALIZERS.get(normalized, normalized)


def _expand_day_of_weeks(value: Any) -> List[str]:
    date_text = _as_text(value)
    if not date_text:
        return DEFAULT_WEEKDAY_VALUES.copy()

    rows: List[str] = []
    seen = set()
    for token in date_text.split("・"):
        normalized = _as_text(token)
        if not normalized:
            continue
        day_of_week = DAY_OF_WEEK_MAP.get(normalized)
        if not day_of_week or day_of_week in seen:
            continue
        seen.add(day_of_week)
        rows.append(day_of_week)

    return rows or DEFAULT_WEEKDAY_VALUES.copy()


def _select_dinner_budget_distribution(items: List[Any]) -> List[Dict[str, Any]]:
    normalized_items = [item for item in items if isinstance(item, dict)]
    if len(normalized_items) >= DINNER_BUDGET_BUCKET_COUNT:
        return normalized_items[:DINNER_BUDGET_BUCKET_COUNT]
    return normalized_items


def _build_store_price_range_rows(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    collapsed_high_price_vote = 0

    for item in items:
        parsed = _parse_budget_distribution_item(item)
        if not parsed:
            continue

        min_price, max_price, vote = parsed
        if min_price is not None and min_price >= PRICE_RANGE_COLLAPSE_MIN:
            collapsed_high_price_vote += vote
            continue

        rows.append(
            {
                "price_level": len(rows) + 1,
                "min_price": min_price,
                "max_price": max_price,
                "vote": vote,
                "order": len(rows) + 1,
            }
        )

    if rows or collapsed_high_price_vote > 0:
        price_level = len(rows) + 1
        rows.append(
            {
                "price_level": price_level,
                "min_price": PRICE_RANGE_COLLAPSE_MIN,
                "max_price": None,
                "vote": collapsed_high_price_vote,
                "order": price_level,
            }
        )

    return rows


def _parse_budget_distribution_item(
    item: Dict[str, Any]
) -> Optional[Tuple[Optional[int], Optional[int], int]]:
    rate = _as_text(item.get("rate"))
    if not rate:
        return None

    vote = _parse_int(item.get("num")) or 0
    normalized_rate = rate.replace(",", "")

    range_match = RE_PRICE_RANGE.search(normalized_rate.replace("￥", ""))
    if range_match:
        return int(range_match.group(1)), int(range_match.group(2)), vote

    under_match = RE_PRICE_UNDER.search(normalized_rate)
    if under_match:
        return 0, int(under_match.group(1)), vote

    from_match = RE_PRICE_FROM.search(normalized_rate)
    if from_match:
        return int(from_match.group(1)), None, vote

    return None


def _build_opening_hour_row(value: Dict[str, Any]) -> Dict[str, Any]:
    time_text = _as_text(value.get("time"))
    last_order_text = _as_text(value.get("lo"))

    if time_text == "定休日":
        return {
            "open_time": None,
            "close_time": None,
            "closed": True,
            "last_order": {
                "food": "",
                "drink": "",
            },
        }

    open_time, close_time = _parse_time_range(time_text)
    last_order = _parse_last_order(last_order_text, open_time)

    return {
        "open_time": open_time,
        "close_time": close_time,
        "closed": False,
        "last_order": last_order,
    }


def _parse_time_range(value: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    if not value:
        return None, None

    match = RE_TIME_RANGE.match(value)
    if not match:
        return None, None

    start_text, end_text = match.groups()
    start_dt = _build_datetime(start_text)
    end_dt = _build_datetime(end_text)
    if end_dt <= start_dt:
        end_dt = end_dt + timedelta(days=1)

    return start_dt.isoformat(), end_dt.isoformat()


def _parse_last_order(value: Optional[str], open_time: Optional[str]) -> Dict[str, str]:
    if not value:
        return {"food": "", "drink": ""}

    food_match = RE_LAST_ORDER_FOOD.search(value)
    drink_match = RE_LAST_ORDER_DRINK.search(value)

    if food_match or drink_match:
        food = _build_last_order_datetime(food_match.group(1), open_time) if food_match else ""
        drink = _build_last_order_datetime(drink_match.group(1), open_time) if drink_match else ""
        return {
            "food": food,
            "drink": drink,
        }

    single_match = RE_LAST_ORDER_SINGLE.search(value)
    if single_match:
        resolved = _build_last_order_datetime(single_match.group(1), open_time)
        return {
            "food": resolved,
            "drink": resolved,
        }

    return {"food": "", "drink": ""}


def _build_last_order_datetime(time_text: str, open_time: Optional[str]) -> str:
    last_order_dt = _build_datetime(time_text)
    if open_time:
        try:
            open_dt = datetime.fromisoformat(open_time)
            if last_order_dt <= open_dt:
                last_order_dt = last_order_dt + timedelta(days=1)
        except ValueError:
            pass
    return last_order_dt.isoformat()


def _build_datetime(time_text: str) -> datetime:
    hour, minute = time_text.split(":")
    return BASE_DATE.replace(hour=int(hour), minute=int(minute))


def _parse_float(value: Any) -> Optional[float]:
    if value is None:
        return None
    try:
        return float(str(value))
    except (TypeError, ValueError):
        return None


def _parse_int(value: Any) -> Optional[int]:
    text = _as_text(value)
    if not text:
        return None
    digits = RE_NON_DIGIT.sub("", text)
    if not digits:
        return None
    return int(digits)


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
