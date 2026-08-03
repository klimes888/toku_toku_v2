from __future__ import annotations

import argparse
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[1]))
    sys.path.append(str(Path(__file__).resolve().parent))

from tabelog_images import download_tabelog_images
from tabelog_menu import extract_tabelog_menu
from tabelog_ratings import extract_tabelog_ratings
from tabelog_reviews import extract_tabelog_reviews
from tabelog_store import extract_tabelog_store
from tabelog_table import extract_tabelog_table
from utils import (
    build_cleanup_logger,
    discover_tabelog_store_files,
    resolve_cleanup_paths,
    slug_to_display_name,
    write_json,
)


def _crawler_root() -> Path:
    return Path(__file__).resolve().parents[2]


SEAT_KEYWORD_RULES: List[Tuple[str, Tuple[str, ...]]] = [
    ("カウンター", ("カウンター席", "カウンター", "counter")),
    ("テーブル席", ("テーブル席", "テーブル", "table")),
    ("完全個室", ("完全個室",)),
    ("半個室", ("半個室",)),
    ("座敷", ("座敷", "お座敷")),
    ("掘りごたつ", ("掘りごたつ", "掘り炬燵", "堀りごたつ", "堀り炬燵")),
    ("テラス", ("テラス", "テラス席")),
    ("立ち飲み席", ("立ち飲み",)),
    ("貸切", ("貸切",)),
    ("離れ", ("離れ",)),
]
SEAT_NEGATIVE_PATTERNS = {
    "完全個室": re.compile(r"(?:個室|完全個室)\s*[：: ]?\s*無"),
    "半個室": re.compile(r"半個室\s*[：: ]?\s*無"),
    "貸切": re.compile(r"貸切\s*[：: ]?\s*(?:不可|無)"),
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Cleanup Tabelog crawler outputs into structured JSON"
    )
    parser.add_argument(
        "--crawler-output-root",
        default=str(_crawler_root() / "outputs" / "tabelog-detail"),
        help="Raw Tabelog crawler output root",
    )
    parser.add_argument(
        "--cleanup-output-root",
        default=str(_crawler_root() / "outputs" / "cleanup"),
        help="Cleanup output root",
    )
    parser.add_argument(
        "--logs-dir",
        default=str(_crawler_root() / "outputs" / "cleanup" / "logs"),
        help="Cleanup logs directory",
    )
    parser.add_argument(
        "--log-level",
        default="INFO",
        help="Log level",
    )
    parser.add_argument(
        "--start",
        type=int,
        default=1,
        help="1-based inclusive start index for store directories.",
    )
    parser.add_argument(
        "--end",
        type=int,
        default=None,
        help="1-based inclusive end index for store directories.",
    )
    return parser.parse_args()


def build_tabelog_output(store_key: str, files: List[Path]) -> Dict[str, Any]:
    reviews_payload = extract_tabelog_reviews(files)
    review_items = reviews_payload["items"]
    store_payload = extract_tabelog_store(files)
    store_data = store_payload["store"]
    table_payload = extract_tabelog_table(files)
    table_data = table_payload["table"]
    menu_payload = extract_tabelog_menu(files)
    menu_data = menu_payload["menu"]
    ratings_payload = extract_tabelog_ratings(files)
    ratings_data = ratings_payload["ratings"]
    store_name = (
        store_data.get("store_name")
        if isinstance(store_data, dict) and store_data.get("store_name")
        else slug_to_display_name(store_key)
    )
    actual_store_id = (
        store_data.get("tabelog_store_id")
        if isinstance(store_data, dict) and store_data.get("tabelog_store_id")
        else None
    )

    return {
        "schema_version": "0.6",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "tabelog",
        "store": {
            "store_id": actual_store_id or store_key,
            "store_key": store_key,
            "store_name": store_name,
        },
        "inputs": {
            **reviews_payload["inputs"],
            **store_payload["inputs"],
            **table_payload["inputs"],
            **menu_payload["inputs"],
            **ratings_payload["inputs"],
        },
        "extracted": {
            "reviews": {
                "items": review_items,
                "stats": reviews_payload["stats"],
            },
            "store_page": {
                "data": store_data,
                "stats": store_payload["stats"],
            },
            "table_page": {
                "data": table_data,
                "stats": table_payload["stats"],
            },
            "menu_pages": {
                "data": menu_data,
                "stats": menu_payload["stats"],
            },
            "ratings_page": {
                "data": ratings_data,
                "stats": ratings_payload["stats"],
            },
        },
        "stats": {
            "input_pages": reviews_payload["stats"]["input_pages"]
            + store_payload["stats"]["input_pages"]
            + table_payload["stats"]["input_pages"]
            + menu_payload["stats"]["input_pages"]
            + ratings_payload["stats"]["input_pages"],
            "review_count": len(review_items),
            "store_page_available": bool(store_data),
            "table_page_available": bool(table_data),
            "menu_page_available": bool(menu_data),
            "ratings_page_available": bool(ratings_data),
        },
    }


def write_tabelog_store_outputs(
    output_dir: Path,
    payload: Dict[str, Any],
    menu_image_downloads: Optional[Dict[str, Any]] = None,
    table_seats: Optional[List[Dict[str, Any]]] = None,
    store_images: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[Path, int]:
    store = payload["store"]
    store_key = store.get("store_key") or store["store_id"]
    store_dir = output_dir / store_key
    reviews_dir = store_dir
    reviews_dir.mkdir(parents=True, exist_ok=True)
    _purge_tabelog_review_files(reviews_dir)

    crawled_at = _resolve_crawl_time(payload.get("inputs", {}))
    store_data = payload["extracted"]["store_page"]["data"]
    opened_date = store_data.get("opened_date") if isinstance(store_data, dict) else None

    store_meta = {
        "schema_version": payload["schema_version"],
        "generated_at": payload["generated_at"],
        "source": payload["source"],
        "store": store,
        "inputs": payload["inputs"],
        "stats": payload["stats"],
        "extracted": {
            "reviews": {"stats": payload["extracted"]["reviews"]["stats"]},
            "store_page": {"stats": payload["extracted"]["store_page"]["stats"]},
            "table_page": {"stats": payload["extracted"]["table_page"]["stats"]},
            "menu_pages": {"stats": payload["extracted"]["menu_pages"]["stats"]},
            "ratings_page": {"stats": payload["extracted"]["ratings_page"]["stats"]},
        },
    }
    if opened_date:
        store_meta["store"]["opened_date"] = opened_date
    if crawled_at:
        store_meta["crawl"] = {"crawled_at": crawled_at}
    write_json(store_dir / "store.json", store_meta)

    review_items = payload["extracted"]["reviews"]["items"]
    write_json(
        reviews_dir / "reviews.json",
        {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "review_count": len(review_items),
            "reviews": review_items,
        },
    )

    if store_data:
        store_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "inputs": {
                "store_html_files": payload["inputs"].get("store_html_files", []),
                "used_store_html": payload["inputs"].get("used_store_html"),
            },
            "store_page": store_data,
        }
        if crawled_at:
            store_payload["crawl"] = {"crawled_at": crawled_at}
        if store_images:
            store_payload["images"] = store_images
        write_json(store_dir / "tabelog.store.json", store_payload)

    table_data = payload["extracted"]["table_page"]["data"]
    if table_data:
        inferred_seats = infer_tabelog_seats(table_data)
        merged_seats = _merge_seat_entries(inferred_seats, table_seats or [])
        table_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "inputs": {
                "table_html_files": payload["inputs"].get("table_html_files", []),
                "used_table_html": payload["inputs"].get("used_table_html"),
            },
            "table_page": table_data,
        }
        if merged_seats:
            table_payload["seats"] = merged_seats
        write_json(store_dir / "tabelog.table.json", table_payload)

    menu_data = payload["extracted"]["menu_pages"]["data"]
    if menu_data and menu_image_downloads:
        _attach_menu_images(menu_data, menu_image_downloads)
    if menu_data:
        menu_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "inputs": {
                "menu_html_files": payload["inputs"].get("menu_html_files", []),
                "menu_party_html_files": payload["inputs"].get("menu_party_html_files", []),
                "menu_drink_html_files": payload["inputs"].get("menu_drink_html_files", []),
                "menu_party_detail_html_files": payload["inputs"].get(
                    "menu_party_detail_html_files", []
                ),
                "used_menu_html": payload["inputs"].get("used_menu_html"),
                "used_menu_party_html": payload["inputs"].get("used_menu_party_html"),
                "used_menu_drink_html": payload["inputs"].get("used_menu_drink_html"),
            },
            "menu_pages": menu_data,
        }
        if crawled_at:
            menu_payload["crawl"] = {"crawled_at": crawled_at}
        if menu_image_downloads:
            menu_payload["menu_image_downloads"] = menu_image_downloads
        write_json(store_dir / "tabelog.menu.json", menu_payload)

    ratings_data = payload["extracted"]["ratings_page"]["data"]
    if ratings_data:
        ratings_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "inputs": {
                "ratings_html_files": payload["inputs"].get("ratings_html_files", []),
                "used_ratings_html": payload["inputs"].get("used_ratings_html"),
            },
            "ratings_page": ratings_data,
        }
        if crawled_at:
            ratings_payload["crawl"] = {"crawled_at": crawled_at}
        write_json(store_dir / "tabelog.ratings.json", ratings_payload)

    return store_dir, len(review_items)


def infer_tabelog_seats(table_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    if not isinstance(table_data, dict):
        return []

    entries: List[Dict[str, Any]] = []
    seen = set()
    for text in _collect_table_seat_texts(table_data):
        for seat_type in _extract_seat_types_from_text(text):
            if seat_type in seen:
                continue
            seen.add(seat_type)
            entries.append({"type": seat_type, "url": None})
    return entries


def _collect_table_seat_texts(table_data: Dict[str, Any]) -> List[str]:
    texts: List[str] = []
    for table in table_data.get("tables") or []:
        if not isinstance(table, dict):
            continue
        for row in table.get("rows") or []:
            if not isinstance(row, dict):
                continue
            header = " ".join(
                cell.get("text") or ""
                for cell in (row.get("headers") or [])
                if isinstance(cell, dict)
            ).strip()
            value = " ".join(
                cell.get("text") or ""
                for cell in (row.get("values") or [])
                if isinstance(cell, dict)
            ).strip()
            merged = " ".join(part for part in (header, value) if part).strip()
            if merged:
                texts.append(merged)
    for definition_list in table_data.get("definition_lists") or []:
        if not isinstance(definition_list, dict):
            continue
        for pair in definition_list.get("pairs") or []:
            if not isinstance(pair, dict):
                continue
            merged = " ".join(
                part for part in (pair.get("term"), pair.get("description")) if part
            ).strip()
            if merged:
                texts.append(merged)
    return texts


def _extract_seat_types_from_text(text: str) -> List[str]:
    if not text:
        return []

    matched: List[str] = []
    normalized = re.sub(r"\s+", " ", text)
    for seat_type, keywords in SEAT_KEYWORD_RULES:
        pattern = SEAT_NEGATIVE_PATTERNS.get(seat_type)
        if pattern and pattern.search(normalized):
            continue
        if any(keyword in normalized for keyword in keywords):
            matched.append(seat_type)
    return matched


def _merge_seat_entries(
    inferred_seats: List[Dict[str, Any]], image_seats: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    merged: List[Dict[str, Any]] = []
    seen = set()
    for seat in image_seats + inferred_seats:
        if not isinstance(seat, dict):
            continue
        seat_type = seat.get("type")
        if not seat_type or seat_type in seen:
            continue
        seen.add(seat_type)
        merged.append({"type": seat_type, "url": seat.get("url")})
    return merged


def _resolve_crawl_time(inputs: Dict[str, Any]) -> Optional[str]:
    if not isinstance(inputs, dict):
        return None
    candidates: List[str] = []
    used = inputs.get("used_store_html")
    if used:
        candidates.append(str(used))
    for key in (
        "store_html_files",
        "table_html_files",
        "menu_html_files",
        "menu_party_html_files",
        "menu_drink_html_files",
        "menu_party_detail_html_files",
        "ratings_html_files",
        "review_list_pages",
        "review_detail_pages",
    ):
        files = inputs.get(key)
        if isinstance(files, list):
            candidates.extend([str(path) for path in files if path])
    for path_str in candidates:
        try:
            path = Path(path_str)
        except TypeError:
            continue
        if not path.exists():
            continue
        try:
            ts = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
            return ts.isoformat()
        except OSError:
            continue
    return None


def _attach_menu_images(menu_data: Dict[str, Any], menu_image_downloads: Dict[str, Any]) -> None:
    items = menu_image_downloads.get("items") if isinstance(menu_image_downloads, dict) else None
    if not items:
        return

    def _norm(value: Optional[str]) -> str:
        return " ".join((value or "").split()).strip().lower()

    by_name: Dict[str, Dict[str, Any]] = {}
    for item in items:
        name = _norm(item.get("menu_name"))
        if not name or name in by_name:
            continue
        by_name[name] = item

    def _attach(entries: Any) -> None:
        if not isinstance(entries, list):
            return
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            title = _norm(entry.get("title"))
            if not title:
                continue
            image_item = by_name.get(title)
            if not image_item:
                continue

            downloaded_file = image_item.get("downloaded_file")
            filename = image_item.get("filename")
            file_stem = Path(filename).stem if filename else None
            source_image_url = image_item.get("image_url")

            entry["image"] = {
                "source_image_url": source_image_url,
                "downloaded_file": downloaded_file,
                "filename": filename,
                "file_stem": file_stem,
            }
            entry["source_image_url"] = source_image_url
            entry["downloaded_file"] = downloaded_file
            entry["image_file"] = filename
            if file_stem:
                entry["image_url"] = file_stem

    _attach(menu_data.get("menu"))
    _attach(menu_data.get("party_menu"))
    _attach(menu_data.get("drink_menu"))


def _purge_tabelog_review_files(reviews_dir: Path) -> None:
    for file_path in reviews_dir.glob("*.json"):
        try:
            file_path.unlink()
        except FileNotFoundError:
            pass


def process_tabelog_source(
    grouped_files: Dict[str, List[Path]],
    output_dir: Path,
    logger,
    start: int = 1,
    end: Optional[int] = None,
) -> Dict[str, int]:
    written = 0
    failed = 0
    image_failed = 0

    items = list(grouped_files.items())
    start_ordinal = max(start, 1)
    end_ordinal = len(items) if end is None else min(max(end, 1), len(items))
    sliced_items = items[start_ordinal - 1 : end_ordinal]

    logger.info(
        "[cleanup] store_range start=%s end=%s selected=%s total=%s",
        start_ordinal,
        end_ordinal,
        len(sliced_items),
        len(items),
    )

    for store_key, files in sliced_items:
        try:
            output_payload = build_tabelog_output(store_key, files)
            image_downloads = None
            try:
                image_downloads = download_tabelog_images(files, store_key)
            except Exception as exc:  # pylint: disable=broad-except
                image_failed += 1
                logger.warning("[tabelog] image download failed store=%s error=%s", store_key, exc)

            store_dir, review_count = write_tabelog_store_outputs(
                output_dir,
                output_payload,
                menu_image_downloads=(image_downloads or {}).get("menu"),
                table_seats=[
                    {"type": item.get("type"), "url": item.get("url")}
                    for item in (image_downloads or {}).get("seat", {}).get("items", [])
                    if item.get("type") and item.get("url")
                ]
                or None,
                store_images=[
                    {
                        "title": item.get("title"),
                        "file": item.get("downloaded_file"),
                        "url": item.get("url"),
                    }
                    for item in (image_downloads or {}).get("store", {}).get("items", [])
                    if item.get("title")
                ]
                or None,
            )
            written += 1
            logger.info(
                "[tabelog] cleaned store=%s pages=%s reviews=%s -> %s",
                store_key,
                output_payload["stats"]["input_pages"],
                review_count,
                store_dir,
            )
        except Exception as exc:  # pylint: disable=broad-except
            failed += 1
            logger.warning("[tabelog] failed store=%s error=%s", store_key, exc)

    return {"written": written, "failed": failed, "image_failed": image_failed}


def main() -> None:
    args = parse_args()
    paths = resolve_cleanup_paths(
        crawler_output_root=args.crawler_output_root,
        cleanup_output_root=args.cleanup_output_root,
        logs_dir=args.logs_dir,
    )
    os.environ["CRAWLER_CLEANUP_IMAGES_ROOT"] = str(
        paths.cleanup_output_root.parent.parent / "cleanup-images" / paths.cleanup_output_root.name
    )
    logger = build_cleanup_logger(paths.logs_dir, level=args.log_level)

    logger.info("[cleanup] input_dir=%s", paths.tabelog_input_dir)
    logger.info("[cleanup] output_dir=%s", paths.cleanup_data_dir)
    tabelog_grouped = discover_tabelog_store_files(paths.tabelog_input_dir)
    logger.info("[tabelog] discovered stores=%s", len(tabelog_grouped))
    summary = process_tabelog_source(
        grouped_files=tabelog_grouped,
        output_dir=paths.cleanup_data_dir,
        logger=logger,
        start=args.start,
        end=args.end,
    )

    logger.info(
        "cleanup completed | tabelog written=%s failed=%s image_failed=%s",
        summary["written"],
        summary["failed"],
        summary["image_failed"],
    )


if __name__ == "__main__":
    main()
