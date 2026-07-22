from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[1]))

from common.fs import ensure_timestamped_run_dir, resolve_latest_dated_dir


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
RE_TABLELOG_STORE_FROM_DETAIL_URL = re.compile(
    r"^(https?://tabelog\.com/[^/]+/A\d+/A\d+/\d+)(?:/|$)"
)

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

SEAT_TYPE_MAP = {
    "テーブル席": "table",
    "完全個室": "private_room",
    "カウンター": "counter",
    "座敷": "room",
    "掘りごたつ": "digging_kotatsu",
    "立ち飲み席": "stand_bar",
    "半個室": "semi_private_room",
    "テラス": "terrace",
    "貸切": "booking",
    "離れ": "Separation",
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


class MappingIssueCollector:
    def __init__(self) -> None:
        self._issues: List[Dict[str, Any]] = []

    def add(
        self,
        *,
        category: str,
        reason: str,
        value: Any = None,
        context: Optional[Dict[str, Any]] = None,
    ) -> None:
        self._issues.append(
            {
                "category": category,
                "reason": reason,
                "value": value,
                "context": context or {},
            }
        )

    def payload(self, *, store_ref: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "store_ref": store_ref,
            "total_issues": len(self._issues),
            "issues": self._issues,
        }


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
    parser.add_argument(
        "--cleanup-images-root",
        default=str(_crawler_root() / "outputs" / "cleanup-images"),
        help="Cleanup images root",
    )
    parser.add_argument(
        "--list-up-store-root",
        default=str(_crawler_root() / "outputs" / "list-up-store" / "tabelog"),
        help="List-up-store tabelog output root",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    extract_root = resolve_extract_root(Path(args.extract_root).resolve())
    output_root = ensure_timestamped_run_dir(Path(args.output_root).resolve())
    cleanup_images_root = resolve_latest_optional_root(Path(args.cleanup_images_root).resolve())
    list_up_store_root = resolve_latest_optional_root(Path(args.list_up_store_root).resolve())

    if not extract_root.exists():
        return

    google_url_by_tabelog_store_id: Dict[str, str] = {}

    for store_dir in sorted(path for path in extract_root.iterdir() if path.is_dir()):
        store_file = store_dir / "store.json"
        if not store_file.exists():
            continue

        payload = _read_json(store_file)
        store = payload.get("store")
        if not isinstance(store, dict):
            continue

        issue_collector = MappingIssueCollector()
        reviews_payload = (
            _read_json(store_dir / "reviews.json")
            if (store_dir / "reviews.json").exists()
            else {}
        )
        tabelog_url = _extract_tabelog_store_url_from_reviews(reviews_payload)
        store_images = build_store_images_payload(
            store=store,
            cleanup_images_root=cleanup_images_root,
            store_dir_name=store_dir.name,
            issue_collector=issue_collector,
        )
        transformed = build_store_payload(
            store,
            thumbnail_url=_resolve_primary_store_thumbnail_url(store_images),
            tabelog_url=tabelog_url,
            issue_collector=issue_collector,
        )
        tabelog_store_id = _as_text(transformed.get("tabelog_store_id"))
        google_url = build_google_maps_search_url(transformed)
        if tabelog_store_id and google_url:
            google_url_by_tabelog_store_id[tabelog_store_id] = google_url
            transformed["google_url"] = google_url
        payments = build_payments_payload(store, issue_collector=issue_collector)
        opening_hours = build_store_opening_hours_payload(store, issue_collector=issue_collector)
        store_price_range = build_store_price_range_payload(store, issue_collector=issue_collector)
        ratings = build_ratings_payload(store, issue_collector=issue_collector)
        menu_payload = _read_json(store_dir / "menu.json") if (store_dir / "menu.json").exists() else {}
        menu_groups, menus, menu_images = build_menu_payloads(
            store=store,
            menu_payload=menu_payload,
            cleanup_images_root=cleanup_images_root,
            store_dir_name=store_dir.name,
            issue_collector=issue_collector,
        )
        seats, seat_images = build_seat_payloads(
            store=store,
            cleanup_images_root=cleanup_images_root,
            store_dir_name=store_dir.name,
            issue_collector=issue_collector,
        )
        store_ref = {
            "store_id": _as_text(store.get("store_id")),
            "tabelog_store_id": _as_text(store.get("tabelog_store_id")),
        }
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
        (out_dir / "store_images.payload.json").write_text(
            json.dumps(store_images, ensure_ascii=False, indent=2),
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
        (out_dir / "menu_groups.payload.json").write_text(
            json.dumps(menu_groups, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "menus.payload.json").write_text(
            json.dumps(menus, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "menu_images.payload.json").write_text(
            json.dumps(menu_images, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "seats.payload.json").write_text(
            json.dumps(seats, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "seat_images.payload.json").write_text(
            json.dumps(seat_images, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (out_dir / "mapping_issues.json").write_text(
            json.dumps(
                issue_collector.payload(store_ref=store_ref),
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    update_list_up_store_google_urls(
        list_up_store_root=list_up_store_root,
        google_url_by_tabelog_store_id=google_url_by_tabelog_store_id,
    )


def resolve_extract_root(root: Path) -> Path:
    latest_run_dir = resolve_latest_dated_dir(root)
    return latest_run_dir if latest_run_dir is not None else root


def resolve_latest_optional_root(root: Path) -> Path:
    latest_run_dir = resolve_latest_dated_dir(root)
    return latest_run_dir if latest_run_dir is not None else root


def build_store_payload(
    store: Dict[str, Any],
    *,
    thumbnail_url: Optional[str] = None,
    tabelog_url: Optional[str] = None,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    fallback_store_id = _as_text(store.get("store_id"))
    slug = f"tabelog-{tabelog_store_id or fallback_store_id or 'store'}"

    description = _as_text(store.get("description")) or ""
    sub_description = _as_text(store.get("sub_description")) or ""
    summary = sub_description or description
    total_rating = _parse_float(
        _deep_get(store, "aggregate_rating", "ratingValue")
    ) or _parse_total_rating(store.get("ratings"))
    tabelog_review_count = _parse_int(_deep_get(store, "aggregate_rating", "ratingCount"))
    price_range = _as_text(store.get("price_range"))
    avg_price = _parse_avg_price(price_range)
    opened_date = _parse_opened_date(_as_text(store.get("opened_date")))

    if price_range and avg_price is None and issue_collector:
        issue_collector.add(
            category="store",
            reason="failed_to_parse_avg_price",
            value=price_range,
        )

    if _as_text(store.get("opened_date")) and opened_date is None and issue_collector:
        issue_collector.add(
            category="store",
            reason="failed_to_parse_opened_date",
            value=store.get("opened_date"),
        )

    return {
        "slug": slug,
        "name": _localized_text(_as_text(store.get("store_name"))),
        "descript": _localized_text(description),
        "genres": _normalize_string_list(store.get("genres")),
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
        "thumbnail_url": thumbnail_url,
        "telephone": _as_text(store.get("telephone")),
        "opened_date": opened_date,
        "total_rating": total_rating,
        "tabelog_review_count": tabelog_review_count,
        "tabelog_url": tabelog_url,
        "sns": {
            "instagram": _as_text(store.get("instagram")) or "",
        },
        "operational_info": _build_operational_info_payload(store),
        "budget_distribution": _normalize_budget_distribution(
            store.get("budget_distribution")
        ),
        "assessment_distribution": _normalize_assessment_distribution(
            store.get("assessment_distribution")
        ),
    }


def _build_operational_info_payload(store: Dict[str, Any]) -> Dict[str, Any]:
    operational = store.get("store_operational")
    if not isinstance(operational, dict):
        return {}

    return {
        "reservation": _normalize_status_detail_payload(operational.get("reservation")),
        "charge": _as_text(operational.get("charge")),
        "seat_count": _parse_int(operational.get("seat_count")),
        "seat_count_text": _as_text(operational.get("seat_count_text")),
        "max_reservation_party_size": _parse_int(
            operational.get("max_reservation_party_size")
        ),
        "max_reservation_party_size_text": _as_text(
            operational.get("max_reservation_party_size_text")
        ),
        "private_room": _normalize_status_detail_payload(operational.get("private_room")),
        "charter": _normalize_status_detail_payload(operational.get("charter")),
        "smoking": _normalize_status_detail_payload(operational.get("smoking")),
        "parking": _as_text(operational.get("parking")),
        "space_facilities": _normalize_string_list(operational.get("space_facilities")),
        "service_features": _normalize_string_list(operational.get("service_features")),
    }


def _normalize_status_detail_payload(value: Any) -> Optional[Dict[str, Optional[str]]]:
    if not isinstance(value, dict):
        return None

    status = _as_text(value.get("status"))
    detail = _as_text(value.get("detail"))
    raw = _as_text(value.get("raw"))
    if not status and not detail and not raw:
        return None

    return {
        "status": status,
        "detail": detail,
        "raw": raw,
    }


def _normalize_budget_distribution(value: Any) -> List[Dict[str, Any]]:
    if not isinstance(value, list):
        return []

    items: List[Dict[str, Any]] = []
    for entry in value:
        if not isinstance(entry, dict):
            continue
        normalized = {
            "label": _as_text(entry.get("label")),
            "ratio": _parse_float(entry.get("ratio")),
            "count_text": _as_text(entry.get("count_text")),
        }
        if any(item is not None for item in normalized.values()):
            items.append(normalized)
    return items


def _normalize_assessment_distribution(value: Any) -> List[Dict[str, Any]]:
    if not isinstance(value, list):
        return []

    items: List[Dict[str, Any]] = []
    for entry in value:
        if not isinstance(entry, dict):
            continue
        normalized = {
            "label": _as_text(entry.get("label")),
            "score": _parse_float(entry.get("score")),
        }
        if any(item is not None for item in normalized.values()):
            items.append(normalized)
    return items


def _normalize_tabelog_store_url(detail_url: Any) -> Optional[str]:
    text = _as_text(detail_url)
    if not text:
        return None
    match = RE_TABLELOG_STORE_FROM_DETAIL_URL.match(text)
    if not match:
        return None
    return f"{match.group(1)}/"


def _extract_tabelog_store_url_from_reviews(reviews_payload: Dict[str, Any]) -> Optional[str]:
    comments = reviews_payload.get("comments")
    if not isinstance(comments, list):
        return None
    for comment in comments:
        if not isinstance(comment, dict):
            continue
        normalized = _normalize_tabelog_store_url(comment.get("detail_url"))
        if normalized:
            return normalized
    return None


def build_google_maps_search_url(store_payload: Dict[str, Any]) -> Optional[str]:
    localized_name = store_payload.get("name")
    address_payload = store_payload.get("address")

    store_name = ""
    if isinstance(localized_name, dict):
        store_name = _as_text(localized_name.get("ja")) or ""

    address = _stringify_google_search_address(address_payload)
    query = " ".join(part for part in [store_name, address] if part)

    if not query:
        return None

    return f"https://www.google.com/maps/search/?api=1&query={quote(query, safe='')}"


def update_list_up_store_google_urls(
    *,
    list_up_store_root: Path,
    google_url_by_tabelog_store_id: Dict[str, str],
) -> None:
    if not list_up_store_root.exists() or not google_url_by_tabelog_store_id:
        return

    for json_path in sorted(list_up_store_root.glob("*.json")):
        payload = _read_json(json_path)
        stores = payload.get("stores")
        if not isinstance(stores, list):
            continue

        changed = False
        for store in stores:
            if not isinstance(store, dict):
                continue

            store_id = _as_text(store.get("store_id"))
            if not store_id:
                continue

            google_url = google_url_by_tabelog_store_id.get(store_id)
            if not google_url:
                continue

            if store.get("google_url") == google_url:
                continue

            store["google_url"] = google_url
            changed = True

        if changed:
            json_path.write_text(
                json.dumps(payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )


def build_store_images_payload(
    *,
    store: Dict[str, Any],
    cleanup_images_root: Path,
    store_dir_name: str,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    assets_by_stem = _collect_assets_by_stem(cleanup_images_root, store_dir_name, "main")
    store_image_items: List[Dict[str, Any]] = []

    stems = sorted(assets_by_stem.keys())
    if not stems and issue_collector:
        issue_collector.add(
            category="store_images",
            reason="missing_main_cleanup_assets",
            value=store_dir_name,
        )

    for stem_index, stem in enumerate(stems):
        assets = assets_by_stem.get(stem, [])
        if not assets and issue_collector:
            issue_collector.add(
                category="store_images",
                reason="missing_cleanup_asset_for_image_stem",
                value=stem,
            )
            continue

        for file_index, asset in enumerate(assets):
            absolute_order = stem_index + file_index
            store_image_items.append(
                {
                    "caption": _localized_text(_as_text(store.get("store_name"))),
                    "file_name": asset["file_name"],
                    "file_path": asset["absolute_path"],
                    "file_stem": asset["file_stem"],
                    "order": absolute_order,
                    "relative_path": asset["relative_path"],
                    "source": _build_store_image_source(
                        store_id=store_id or "",
                        relative_path=asset["relative_path"],
                        order=absolute_order,
                    ),
                    "type": "thumbnail" if absolute_order == 0 else "gallery",
                }
            )

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "store_images": store_image_items,
    }


def build_payments_payload(
    store: Dict[str, Any],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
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
        if not current_payment_type and detail_values:
            if issue_collector:
                issue_collector.add(
                    category="payments",
                    reason="detail_without_supported_header",
                    value=item,
                )
            continue

        if current_payment_type and not detail_values:
            if issue_collector:
                issue_collector.add(
                    category="payments",
                    reason="failed_to_parse_detail_values",
                    value=item,
                    context={"payment_type": current_payment_type},
                )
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


def build_store_opening_hours_payload(
    store: Dict[str, Any],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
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

            row = _build_opening_hour_row(value, issue_collector=issue_collector)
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


def build_store_price_range_payload(
    store: Dict[str, Any],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    budget_distribution = store.get("budget_distribution")
    items = budget_distribution if isinstance(budget_distribution, list) else []
    dinner_items = _select_dinner_budget_distribution(items)
    store_price_range = _build_store_price_range_rows(
        dinner_items,
        issue_collector=issue_collector,
    )

    return {
        "store_ref": {
            "store_id": store_id,
            "tabelog_store_id": tabelog_store_id,
        },
        "store_price_range": store_price_range,
    }


def build_ratings_payload(
    store: Dict[str, Any],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    raw_ratings = store.get("ratings")
    items = raw_ratings if isinstance(raw_ratings, list) else []
    ratings: List[Dict[str, Any]] = []

    for item in items:
        if not isinstance(item, dict):
            continue

        title = _as_text(item.get("title")) or ""
        rating_type = RATING_TYPE_MAP.get(title)
        rating_value = _parse_float(item.get("value"))
        if not rating_type:
            if issue_collector:
                issue_collector.add(
                    category="ratings",
                    reason="unsupported_rating_title",
                    value=title,
                )
            continue
        if rating_value is None:
            if issue_collector:
                issue_collector.add(
                    category="ratings",
                    reason="failed_to_parse_rating_value",
                    value=item.get("value"),
                    context={"title": title},
                )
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


def build_menu_payloads(
    *,
    store: Dict[str, Any],
    menu_payload: Dict[str, Any],
    cleanup_images_root: Path,
    store_dir_name: str,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any], Dict[str, Any]]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    menu_records = menu_payload.get("menu") if isinstance(menu_payload.get("menu"), list) else []
    assets_by_stem = _collect_menu_assets_by_stem(cleanup_images_root, store_dir_name)

    group_items: List[Dict[str, Any]] = []
    group_key_to_item: Dict[str, Dict[str, Any]] = {}
    menu_items: List[Dict[str, Any]] = []
    menu_image_items: List[Dict[str, Any]] = []

    for index, record in enumerate(menu_records):
        if not isinstance(record, dict):
            continue

        group_name = _as_text(record.get("group"))
        group_description_segments = _normalize_rich_text(record.get("group_description"))
        group_description_text = _stringify_rich_text(group_description_segments)
        group_key = None

        if group_name:
            group_key = _build_stable_id(store_id or "", group_name, group_description_text)
            if group_key not in group_key_to_item:
                group_doc = {
                    "description": _localized_text(group_description_text),
                    "key": group_key,
                    "name": _localized_text(group_name),
                    "order": index,
                    "slug": group_key,
                }
                group_key_to_item[group_key] = group_doc
                group_items.append(group_doc)

        title = _as_text(record.get("title")) or f"untitled-menu-{index + 1}"
        price_text = _as_text(record.get("price"))
        image_stem = _normalize_image_stem(record.get("image_url"))
        menu_type = _normalize_menu_type(
            record.get("type"),
            price_text=price_text,
            image_stem=image_stem,
        )
        menu_key = _build_stable_id(
            store_id or "",
            menu_type,
            group_name or "",
            title,
            price_text or "",
            image_stem or "",
            str(index),
        )

        menu_items.append(
            {
                "currency": "JPY",
                "description": _localized_text(_as_text(record.get("description"))),
                "group_key": group_key,
                "is_signature": bool(record.get("is_signature")),
                "key": menu_key,
                "order": index,
                "price_amount": _parse_int(price_text),
                "price_note": _as_text(record.get("including_tax")),
                "price_text": price_text,
                "thumbnail_url": image_stem,
                "title": _localized_text(title),
                "type": menu_type,
            }
        )

        menu_assets = assets_by_stem.get(image_stem or "", [])
        if image_stem and not menu_assets and issue_collector:
            issue_collector.add(
                category="menu_images",
                reason="missing_cleanup_asset_for_image_stem",
                value=image_stem,
                context={"menu_title": title, "menu_order": index},
            )
        for asset_index, asset in enumerate(menu_assets):
            menu_image_items.append(
                {
                    "caption": _localized_text(title),
                    "file_name": asset["file_name"],
                    "file_path": asset["absolute_path"],
                    "file_stem": asset["file_stem"],
                    "menu_key": menu_key,
                    "order": asset_index,
                    "relative_path": asset["relative_path"],
                    "source": _build_menu_image_source(
                        store_id=store_id or "",
                        menu_order=index,
                        menu_type=menu_type,
                        menu_title=title,
                        price_text=price_text,
                        relative_path=asset["relative_path"],
                        order=asset_index,
                    ),
                    "type": "thumbnail" if asset_index == 0 else "menu",
                }
            )

    store_ref = {
        "store_id": store_id,
        "tabelog_store_id": tabelog_store_id,
    }
    return (
        {"store_ref": store_ref, "menu_groups": group_items},
        {"store_ref": store_ref, "menus": menu_items},
        {"store_ref": store_ref, "menu_images": menu_image_items},
    )


def build_seat_payloads(
    *,
    store: Dict[str, Any],
    cleanup_images_root: Path,
    store_dir_name: str,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    store_id = _as_text(store.get("store_id"))
    tabelog_store_id = _as_text(store.get("tabelog_store_id"))
    raw_seats = store.get("seats") if isinstance(store.get("seats"), list) else []
    assets_by_stem = _collect_assets_by_stem(cleanup_images_root, store_dir_name, "seat")

    grouped: Dict[str, Dict[str, Any]] = {}
    for index, seat in enumerate(raw_seats):
        if not isinstance(seat, dict):
            continue

        raw_type = _as_text(seat.get("type"))
        normalized_type = SEAT_TYPE_MAP.get(raw_type or "")
        image_stem = _normalize_image_stem(seat.get("url"))

        if not normalized_type:
            if issue_collector:
                issue_collector.add(
                    category="seats",
                    reason="unsupported_seat_type",
                    value=raw_type,
                    context={"seat_order": index},
                )
            continue

        key = _build_stable_id(store_id or "", normalized_type)
        if key not in grouped:
            grouped[key] = {
                "image_stems": [],
                "key": key,
                "order": index,
                "raw_type": raw_type,
                "type": normalized_type,
            }

        if image_stem:
            grouped[key]["image_stems"].append(image_stem)

    seat_items: List[Dict[str, Any]] = []
    seat_image_items: List[Dict[str, Any]] = []

    for group in grouped.values():
        image_stems = _dedupe(group["image_stems"])
        seat_items.append(
            {
                "key": group["key"],
                "order": group["order"],
                "raw_type": group["raw_type"],
                "thumbnail_url": image_stems[0] if image_stems else None,
                "type": group["type"],
            }
        )

        for asset_index, image_stem in enumerate(image_stems):
            assets = assets_by_stem.get(image_stem, [])
            if not assets and issue_collector:
                issue_collector.add(
                    category="seat_images",
                    reason="missing_cleanup_asset_for_image_stem",
                    value=image_stem,
                    context={"seat_type": group["type"]},
                )
            for file_index, asset in enumerate(assets_by_stem.get(image_stem, [])):
                absolute_order = asset_index + file_index
                seat_image_items.append(
                    {
                        "caption": _localized_text(group["raw_type"]),
                        "file_name": asset["file_name"],
                        "file_path": asset["absolute_path"],
                        "file_stem": asset["file_stem"],
                        "order": absolute_order,
                        "relative_path": asset["relative_path"],
                        "seat_key": group["key"],
                        "source": _build_seat_image_source(
                            store_id=store_id or "",
                            seat_type=group["type"],
                            relative_path=asset["relative_path"],
                            order=absolute_order,
                        ),
                        "type": "seats",
                    }
                )

    store_ref = {
        "store_id": store_id,
        "tabelog_store_id": tabelog_store_id,
    }
    return (
        {"store_ref": store_ref, "seats": seat_items},
        {"store_ref": store_ref, "seat_images": seat_image_items},
    )


def _localized_text(value: Optional[str]) -> Dict[str, str]:
    return {
        "en": "",
        "ja": value or "",
        "ko": "",
    }


def _normalize_string_list(value: Any) -> List[str]:
    if not isinstance(value, list):
        return []

    return _dedupe([text for text in (_as_text(item) for item in value) if text])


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


def _stringify_google_search_address(raw: Any) -> str:
    if not isinstance(raw, dict):
        return ""

    ja_address = raw.get("ja")
    if not isinstance(ja_address, dict):
        return ""

    country = _as_text(ja_address.get("address_country"))
    if country == "JP":
        country = None

    return "".join(
        part
        for part in (
            country,
            _as_text(ja_address.get("address_region")),
            _as_text(ja_address.get("address_locality")),
            _as_text(ja_address.get("street_address")),
        )
        if part
    )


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


def _normalize_rich_text(value: Any) -> List[Dict[str, Any]]:
    if not isinstance(value, list):
        return []
    return [segment for segment in value if isinstance(segment, dict)]


def _stringify_rich_text(value: List[Dict[str, Any]]) -> str:
    return "\n".join(
        text
        for text in (_as_text(segment.get("text")) for segment in value)
        if text
    )


def _normalize_image_stem(value: Any) -> Optional[str]:
    normalized = _as_text(value)
    if not normalized:
        return None
    return re.sub(r"\.[a-z0-9]+$", "", normalized, flags=re.IGNORECASE)


def _normalize_menu_type(
    value: Any,
    *,
    price_text: Optional[str] = None,
    image_stem: Optional[str] = None,
) -> str:
    normalized = _as_text(value)
    has_price = bool(_as_text(price_text))
    has_image = bool(_as_text(image_stem))

    if not has_price and not has_image:
        return "info"

    if normalized == "party":
        return "party"
    if normalized == "drink":
        return "drink"
    if normalized == "info":
        return "info"
    return "food"


def _dedupe(items: List[str]) -> List[str]:
    unique: List[str] = []
    seen = set()
    for item in items:
        if not item or item in seen:
            continue
        seen.add(item)
        unique.append(item)
    return unique


def _collect_menu_assets_by_stem(
    cleanup_images_root: Path,
    store_dir_name: str,
) -> Dict[str, List[Dict[str, str]]]:
    return _collect_assets_by_stem(cleanup_images_root, store_dir_name, "menu")


def _collect_assets_by_stem(
    cleanup_images_root: Path,
    store_dir_name: str,
    category: str,
) -> Dict[str, List[Dict[str, str]]]:
    asset_dir = _resolve_cleanup_images_dir(cleanup_images_root, store_dir_name)
    category_dir = asset_dir / category
    if not category_dir.exists():
        return {}

    assets_by_stem: Dict[str, List[Dict[str, str]]] = {}
    for file_path in sorted(path for path in category_dir.iterdir() if path.is_file()):
        file_stem = file_path.stem
        assets_by_stem.setdefault(file_stem, []).append(
            {
                "absolute_path": str(file_path.resolve()),
                "file_name": file_path.name,
                "file_stem": file_stem,
                "relative_path": str(Path(category) / file_path.name),
            }
        )
    return assets_by_stem


def _resolve_cleanup_images_dir(cleanup_images_root: Path, store_dir_name: str) -> Path:
    candidates = [store_dir_name, store_dir_name.replace("_", "-")]
    for candidate in candidates:
        path = cleanup_images_root / candidate
        if path.exists():
            return path
    return cleanup_images_root / candidates[-1]


def _build_stable_id(*parts: str) -> str:
    return hashlib.sha1("::".join(parts).encode("utf-8")).hexdigest()[:16]


def _build_menu_image_source(
    *,
    store_id: str,
    menu_order: int,
    menu_type: str,
    menu_title: str,
    price_text: Optional[str],
    relative_path: str,
    order: int,
) -> str:
    return "::".join(
        [
            "crawler",
            store_id,
            str(menu_order),
            menu_type,
            menu_title,
            price_text or "",
            relative_path,
            str(order),
        ]
    )


def _build_store_image_source(
    *,
    store_id: str,
    relative_path: str,
    order: int,
) -> str:
    return "::".join(
        [
            "crawler",
            store_id,
            "store",
            relative_path,
            str(order),
        ]
    )


def _build_seat_image_source(
    *,
    store_id: str,
    seat_type: str,
    relative_path: str,
    order: int,
) -> str:
    return "::".join(
        [
            "crawler",
            store_id,
            "seat",
            seat_type,
            relative_path,
            str(order),
        ]
    )


def _select_dinner_budget_distribution(items: List[Any]) -> List[Dict[str, Any]]:
    normalized_items = [item for item in items if isinstance(item, dict)]
    if len(normalized_items) >= DINNER_BUDGET_BUCKET_COUNT:
        return normalized_items[:DINNER_BUDGET_BUCKET_COUNT]
    return normalized_items


def _resolve_primary_store_thumbnail_url(store_images: Dict[str, Any]) -> Optional[str]:
    items = store_images.get("store_images")
    if not isinstance(items, list):
        return None

    for item in items:
        if not isinstance(item, dict):
            continue

    for item in items:
        if not isinstance(item, dict):
            continue
        stem = _as_text(item.get("file_stem"))
        if stem:
            return stem

    return None


def _build_store_price_range_rows(
    items: List[Dict[str, Any]],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    collapsed_high_price_vote = 0

    for item in items:
        parsed = _parse_budget_distribution_item(item)
        if not parsed:
            if issue_collector:
                issue_collector.add(
                    category="store_price_range",
                    reason="failed_to_parse_budget_distribution_item",
                    value=item,
                )
            continue

        min_price, max_price, vote = parsed
        # vote == 0 means "no data" for our use case; skip it entirely so it
        # doesn't create meaningless store_price_range documents/relations.
        if vote <= 0:
            continue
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

    # Only append collapsed-high-price bucket when it actually has votes.
    if collapsed_high_price_vote > 0:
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


def _build_opening_hour_row(
    value: Dict[str, Any],
    *,
    issue_collector: Optional[MappingIssueCollector] = None,
) -> Dict[str, Any]:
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
    if time_text and (open_time is None or close_time is None) and issue_collector:
        issue_collector.add(
            category="opening_hours",
            reason="failed_to_parse_time_range",
            value=time_text,
            context={"last_order": last_order_text},
        )
    last_order = _parse_last_order(last_order_text, open_time)
    if last_order_text and not last_order["food"] and not last_order["drink"] and issue_collector:
        issue_collector.add(
            category="opening_hours",
            reason="failed_to_parse_last_order",
            value=last_order_text,
            context={"time": time_text},
        )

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
