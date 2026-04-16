from __future__ import annotations

import argparse
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from v2.cleanup.google_info import extract_google_info
from v2.cleanup.google_reviews import extract_google_reviews
from v2.cleanup.tabelog_reviews import extract_tabelog_reviews
from v2.cleanup.tabelog_store import extract_tabelog_store
from v2.cleanup.tabelog_table import extract_tabelog_table
from v2.cleanup.tabelog_menu import extract_tabelog_menu
from v2.cleanup.tabelog_ratings import extract_tabelog_ratings
from v2.cleanup.tabelog_images import download_tabelog_images
from v2.cleanup.utils import (
    build_cleanup_logger,
    discover_google_store_files,
    discover_tabelog_store_files,
    resolve_cleanup_paths,
    slug_to_display_name,
    write_json,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Cleanup pipeline: raw HTML -> AI-ready structured JSON"
    )
    parser.add_argument(
        "--source",
        choices=["all", "google", "tabelog"],
        default="all",
        help="Select input source to cleanup",
    )
    parser.add_argument(
        "--crawler-output-root",
        default="v2/crawler/outputs",
        help="Raw crawler output root",
    )
    parser.add_argument(
        "--cleanup-output-root",
        default="v2/cleanup/outputs",
        help="Cleanup output root",
    )
    parser.add_argument(
        "--logs-dir",
        default="v2/cleanup/logs",
        help="Cleanup logs directory",
    )
    parser.add_argument(
        "--log-level",
        default="INFO",
        help="Log level",
    )
    return parser.parse_args()


def build_tabelog_output(store_key: str, files: List[Path]) -> Dict:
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

    return {
        "schema_version": "0.6",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "tabelog",
        "store": {
            "store_id": store_key,
            "store_name": slug_to_display_name(store_key),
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


def build_google_output(store_key: str, files: List[Path]) -> Dict:
    reviews_payload = extract_google_reviews(files)
    review_items = reviews_payload["items"]
    info_payload = extract_google_info(files)
    info_data = info_payload["info"]

    return {
        "schema_version": "0.1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": "google",
        "store": {
            "store_id": store_key,
            "store_name": slug_to_display_name(store_key),
        },
        "inputs": {
            **reviews_payload["inputs"],
            **info_payload["inputs"],
        },
        "extracted": {
            "reviews": {
                "items": review_items,
                "stats": reviews_payload["stats"],
            },
            "info": {
                "data": info_data,
                "stats": info_payload["stats"],
            },
        },
        "stats": {
            "input_pages": reviews_payload["stats"]["input_pages"]
            + info_payload["stats"]["input_pages"],
            "review_count": len(review_items),
            "info_available": bool(info_data),
        },
    }


def write_tabelog_store_outputs(
    output_dir: Path,
    payload: Dict,
    menu_image_downloads: Optional[Dict] = None,
    table_seats: Optional[List[Dict]] = None,
    store_images: Optional[List[Dict]] = None,
) -> Tuple[Path, int]:
    store = payload["store"]
    store_key = store["store_id"]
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
            "reviews": {
                "stats": payload["extracted"]["reviews"]["stats"],
            },
            "store_page": {
                "stats": payload["extracted"]["store_page"]["stats"],
            },
            "table_page": {
                "stats": payload["extracted"]["table_page"]["stats"],
            },
            "menu_pages": {
                "stats": payload["extracted"]["menu_pages"]["stats"],
            },
            "ratings_page": {
                "stats": payload["extracted"]["ratings_page"]["stats"],
            },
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
        if table_seats:
            table_payload["seats"] = table_seats
        write_json(store_dir / "tabelog.table.json", table_payload)

    menu_data = payload["extracted"]["menu_pages"]["data"]
    if menu_data and menu_image_downloads:
        _attach_party_menu_images(menu_data, menu_image_downloads)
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


def _attach_party_menu_images(menu_data: Dict, menu_image_downloads: Dict) -> None:
    party_menu = menu_data.get("party_menu")
    if not party_menu:
        return
    items = menu_image_downloads.get("items") if isinstance(menu_image_downloads, dict) else None
    if not items:
        return

    def _norm(value: Optional[str]) -> str:
        return " ".join((value or "").split()).strip().lower()

    by_name: Dict[str, Dict] = {}
    for item in items:
        name = _norm(item.get("menu_name"))
        if not name or name in by_name:
            continue
        by_name[name] = item

    for entry in party_menu:
        title = _norm(entry.get("title"))
        if not title:
            continue
        image_item = by_name.get(title)
        if not image_item:
            continue
        entry["image"] = {
            "image_url": image_item.get("image_url"),
            "downloaded_file": image_item.get("downloaded_file"),
            "filename": image_item.get("filename"),
        }


def write_google_store_outputs(output_dir: Path, payload: Dict) -> Tuple[Path, int]:
    store = payload["store"]
    store_key = store["store_id"]
    store_dir = output_dir / store_key
    reviews_dir = store_dir / "reviews"
    reviews_dir.mkdir(parents=True, exist_ok=True)

    store_meta = {
        "schema_version": payload["schema_version"],
        "generated_at": payload["generated_at"],
        "source": payload["source"],
        "store": store,
        "inputs": payload["inputs"],
        "stats": payload["stats"],
        "extracted": {
            "reviews": {
                "stats": payload["extracted"]["reviews"]["stats"],
            },
            "info": {
                "stats": payload["extracted"]["info"]["stats"],
            },
        },
    }
    write_json(store_dir / "store.json", store_meta)

    review_items = payload["extracted"]["reviews"]["items"]
    index_items = []
    used_names = set()
    for idx, review in enumerate(review_items, start=1):
        filename = _build_review_filename(review, idx, used_names)
        used_names.add(filename)
        review_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "review": review,
        }
        write_json(reviews_dir / filename, review_payload)
        index_items.append(
            {
                "review_id": review.get("review_id"),
                "file": f"reviews/{filename}",
                "rating_value": review.get("rating_value"),
            }
        )

    write_json(
        reviews_dir / "index.json",
        {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "review_count": len(review_items),
            "items": index_items,
        },
    )

    info_data = payload["extracted"]["info"]["data"]
    if info_data:
        info_payload = {
            "schema_version": payload["schema_version"],
            "generated_at": payload["generated_at"],
            "source": payload["source"],
            "store": store,
            "inputs": {
                "info_html_files": payload["inputs"].get("info_html_files", []),
                "used_info_html": payload["inputs"].get("used_info_html"),
            },
            "info": info_data,
        }
        write_json(store_dir / "google.info.json", info_payload)

    return store_dir, len(review_items)


def _build_review_filename(
    review: Dict,
    idx: int,
    used: set,
    prefer_id: bool = True,
) -> str:
    if prefer_id:
        review_id = review.get("review_id")
        if review_id:
            candidate = f"{review_id}.json"
            if candidate not in used:
                return candidate

    counter = idx
    while True:
        candidate = f"review_{counter:04d}.json"
        if candidate not in used:
            return candidate
        counter += 1


def _purge_tabelog_review_files(reviews_dir: Path) -> None:
    for file_path in reviews_dir.glob("*.json"):
        try:
            file_path.unlink()
        except FileNotFoundError:
            pass


def process_google_source(
    grouped_files: Dict[str, List[Path]],
    output_dir: Path,
    logger,
) -> Dict[str, int]:
    written = 0
    failed = 0

    for store_key, files in grouped_files.items():
        try:
            output_payload = build_google_output(store_key, files)
            store_dir, review_count = write_google_store_outputs(output_dir, output_payload)
            written += 1
            logger.info(
                "[google] cleaned store=%s pages=%s reviews=%s -> %s",
                store_key,
                output_payload["stats"]["input_pages"],
                review_count,
                store_dir,
            )
        except Exception as exc:  # pylint: disable=broad-except
            failed += 1
            logger.warning("[google] failed store=%s error=%s", store_key, exc)

    return {"written": written, "failed": failed}


def process_tabelog_source(
    grouped_files: Dict[str, List[Path]],
    output_dir: Path,
    logger,
) -> Dict[str, int]:
    written = 0
    failed = 0
    image_failed = 0

    for store_key, files in grouped_files.items():
        try:
            output_payload = build_tabelog_output(store_key, files)
            image_downloads = None
            try:
                image_downloads = download_tabelog_images(files, store_key)
            except Exception as exc:  # pylint: disable=broad-except
                image_failed += 1
                logger.warning(
                    "[tabelog] image download failed store=%s error=%s", store_key, exc
                )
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
    logger = build_cleanup_logger(paths.logs_dir, level=args.log_level)

    summary = {"google": {"written": 0, "failed": 0}, "tabelog": {"written": 0, "failed": 0}}

    if args.source in {"all", "google"}:
        google_grouped = discover_google_store_files(paths.google_input_dir)
        logger.info("[google] discovered stores=%s", len(google_grouped))
        summary["google"] = process_google_source(
            grouped_files=google_grouped,
            output_dir=paths.google_output_dir,
            logger=logger,
        )

    if args.source in {"all", "tabelog"}:
        tabelog_grouped = discover_tabelog_store_files(paths.tabelog_input_dir)
        logger.info("[tabelog] discovered stores=%s", len(tabelog_grouped))
        summary["tabelog"] = process_tabelog_source(
            grouped_files=tabelog_grouped,
            output_dir=paths.tabelog_output_dir,
            logger=logger,
        )

    logger.info(
        "cleanup completed | google written=%s failed=%s | tabelog written=%s failed=%s",
        summary["google"]["written"],
        summary["google"]["failed"],
        summary["tabelog"]["written"],
        summary["tabelog"]["failed"],
    )


if __name__ == "__main__":
    main()
