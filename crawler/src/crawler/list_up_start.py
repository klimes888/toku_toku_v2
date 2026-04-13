from __future__ import annotations

import argparse
import json
import logging
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import glob

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[3]))

from v2.crawler.google.helpers import build_session, ensure_dir, slugify, utc_now_iso
from v2.crawler.tabelog.review_extractor import (
    extract_review_detail_urls,
    extract_review_pages,
    extract_review_root,
)
from v2.crawler.tabelog.tabelog_crawler import fetch_html, fetch_html_or_none
from v2.crawler.tabelog.menu_extractor import (
    extract_menu_urls,
    extract_party_detail_urls,
    extract_menu_image_items,
)
from v2.crawler.tabelog.image_crawler import (
    build_store_photo_list_url,
    crawl_store_images,
    download_menu_images,
    load_image_config,
)
from v2.crawler.tabelog.ratings_extractor import build_ratings_url
from v2.crawler.tabelog.table_extractor import build_table_url, extract_seat_info
from v2.crawler.tabelog.parser import normalize_tabelog_url


def config_path(relative_path: str) -> Path:
    return Path(__file__).resolve().parents[2] / relative_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Crawl Tabelog store pages from list-up results"
    )
    parser.add_argument(
        "--tabelog-config",
        default=str(config_path("configs/tabelog/config.json")),
        help="Tabelog config path",
    )
    parser.add_argument(
        "--list-up-json",
        default="v2/list-up-store/outputs/tabelog",
        help="List-up JSON path, glob, or directory",
    )
    parser.add_argument("--max-stores", type=int, default=None)
    return parser.parse_args()


def load_json(path: Path) -> Dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, payload: Dict[str, Any]) -> None:
    ensure_dir(path.parent)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def write_text(path: Path, text: str) -> None:
    ensure_dir(path.parent)
    path.write_text(text, encoding="utf-8")


def build_logger(log_dir: Path, level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger("tabelog-listup-crawl")
    if logger.handlers:
        return logger
    ensure_dir(log_dir)
    logger.setLevel(level.upper())
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")
    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    logger.addHandler(stream_handler)
    file_handler = logging.FileHandler(log_dir / "tabelog_listup.log", encoding="utf-8")
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    return logger


def resolve_output_dir(base_dir: str) -> Path:
    root = Path(base_dir)
    if root.is_absolute():
        return ensure_dir(root)
    project_root = Path(__file__).resolve().parents[3]
    return ensure_dir(project_root / "v2" / "crawler" / root)


def _resolve_max_pages(value: Any) -> int:
    if isinstance(value, str) and value.strip().lower() == "max":
        return 1000000
    try:
        return int(value)
    except (TypeError, ValueError):
        return 20


def _resolve_store_key(
    item: Dict[str, Any],
    used_keys: set[str],
    fallback_index: int,
) -> str:
    name = item.get("name")
    store_id = item.get("store_id")

    if name:
        base = slugify(name, max_length=80)
    elif store_id:
        base = str(store_id)
    else:
        base = "store"

    key = base
    if key in used_keys:
        if store_id:
            key = f"{base}_{store_id}"
        else:
            key = f"{base}_{fallback_index}"

    if key in used_keys:
        counter = 2
        while key in used_keys:
            key = f"{base}_{counter}"
            counter += 1

    used_keys.add(key)
    return key


def _dedupe_store_urls(
    stores: List[Dict[str, Any]], allow_duplicates: bool
) -> List[Dict[str, Any]]:
    if allow_duplicates:
        return stores
    seen = set()
    deduped: List[Dict[str, Any]] = []
    for item in stores:
        url = item.get("store_url")
        if not url:
            continue
        norm = normalize_tabelog_url(url)
        if norm in seen:
            continue
        seen.add(norm)
        new_item = dict(item)
        new_item["store_url"] = norm
        deduped.append(new_item)
    return deduped


def _crawl_reviews(
    session: Any,
    store_html: str,
    review_options: Dict[str, Any],
    logger,
) -> Tuple[Optional[str], List[str], List[str]]:
    include_reviews = bool(review_options.get("include_reviews", True))
    include_review_details = bool(review_options.get("include_review_details", False))
    max_review_pages = int(review_options.get("max_review_pages", 20) or 0)
    max_review_details = int(review_options.get("max_review_details", 0) or 0)
    review_delay_sec = float(review_options.get("review_delay_sec", 0.0) or 0.0)
    review_detail_delay_sec = float(
        review_options.get("review_detail_delay_sec", review_delay_sec) or 0.0
    )

    if not store_html or not include_reviews:
        return None, [], []

    review_url = extract_review_root(store_html)
    if review_url:
        logger.info("[Tabelog] review root url=%s", review_url)

    review_htmls: List[str] = []
    review_detail_htmls: List[str] = []

    if review_url:
        first_page_html = fetch_html_or_none(session, review_url)
        if first_page_html:
            logger.info("[Tabelog] review page=1 fetched")
            review_htmls.append(first_page_html)
            _, page_urls = extract_review_pages(first_page_html, review_root=review_url)
            if max_review_pages > 0:
                page_urls = page_urls[:max_review_pages]
            for page_idx, page_url in enumerate(page_urls[1:], start=2):
                if review_delay_sec > 0:
                    time.sleep(review_delay_sec)
                logger.info("[Tabelog] review page=%s url=%s", page_idx, page_url)
                page_html = fetch_html_or_none(session, page_url)
                if not page_html:
                    break
                review_htmls.append(page_html)

        if include_review_details and review_htmls:
            detail_urls: List[str] = []
            seen = set()
            for page_html in review_htmls:
                for detail_url in extract_review_detail_urls(page_html, base_url=review_url):
                    if detail_url in seen:
                        continue
                    seen.add(detail_url)
                    detail_urls.append(detail_url)
            if max_review_details > 0:
                detail_urls = detail_urls[:max_review_details]
            for detail_idx, detail_url in enumerate(detail_urls, start=1):
                if review_detail_delay_sec > 0:
                    time.sleep(review_detail_delay_sec)
                logger.info("[Tabelog] review detail=%s url=%s", detail_idx, detail_url)
                detail_html = fetch_html_or_none(session, detail_url)
                if not detail_html:
                    continue
                review_detail_htmls.append(detail_html)

    return review_url, review_htmls, review_detail_htmls


def crawl_from_listup(args: argparse.Namespace) -> Dict[str, Any]:
    config = load_json(Path(args.tabelog_config))
    listup_paths = _resolve_listup_paths(Path(args.list_up_json))
    listup_payloads: List[Tuple[Path, Dict[str, Any]]] = []
    for path in listup_paths:
        try:
            listup_payloads.append((path, load_json(path)))
        except Exception:  # pylint: disable=broad-except
            continue

    output_conf = config.get("output", {})
    output_dir = resolve_output_dir(output_conf.get("base_dir", "outputs/tabelog"))
    logs_dir = ensure_dir(output_dir.parent / "logs")
    logger = build_logger(logs_dir, level=config.get("logging", {}).get("level", "INFO"))

    crawl_conf = config.get("crawl", {})
    allow_duplicates = bool(crawl_conf.get("allow_duplicates", False))
    store_delay_sec = float(crawl_conf.get("detail_delay_sec", 1.0) or 0.0)
    start_store_id_raw = crawl_conf.get("start_store_id")
    start_store_id = str(start_store_id_raw).strip() if start_store_id_raw else ""
    raw_max_pages = crawl_conf.get("max_pages", "max")
    max_pages = _resolve_max_pages(raw_max_pages)
    start_page = int(crawl_conf.get("start_page", 1) or 1)
    if start_page < 1:
        start_page = 1
    concurrent_workers = int(crawl_conf.get("concurrent_workers", 1) or 1)
    if concurrent_workers < 1:
        concurrent_workers = 1
    fast_mode = bool(crawl_conf.get("fast_mode", False))

    review_options = config.get("review_options", {}) or {}
    table_options = config.get("table_options", {}) or {}
    menu_options = config.get("menu_options", {}) or {}
    ratings_options = config.get("ratings_options", {}) or {}
    image_options = config.get("image_options", {}) or {}
    save_store_html = bool(output_conf.get("save_store_html", True))
    save_table_html = bool(output_conf.get("save_table_html", True))
    save_menu_html = bool(output_conf.get("save_menu_html", True))
    save_menu_detail_html = bool(
        output_conf.get("save_menu_detail_html", save_menu_html)
    )
    save_ratings_html = bool(output_conf.get("save_ratings_html", True))
    save_photo_list_html = bool(output_conf.get("save_photo_list_html", True))
    save_review_html = bool(
        output_conf.get("save_review_html", output_conf.get("save_list_html", True))
    )
    save_review_detail_html = bool(
        output_conf.get(
            "save_review_detail_html",
            output_conf.get("save_menu_html", True),
        )
    )

    if fast_mode:
        logger.info(
            "[Tabelog] fast_mode enabled: disabling images/menu details/review details and zeroing delays"
        )
        store_delay_sec = 0.0
        image_options = {**image_options, "include_store_images": False, "include_menu_images": False}
        menu_options = {**menu_options, "include_menu_details": False, "max_menu_details": 0}
        ratings_options = {**ratings_options, "ratings_delay_sec": 0.0}
        table_options = {**table_options, "table_delay_sec": 0.0}
        if not bool(review_options.get("include_review_details", False)):
            review_options = {
                **review_options,
                "include_review_details": False,
                "max_review_pages": min(int(review_options.get("max_review_pages", 1) or 1), 1),
                "max_review_details": 0,
                "review_delay_sec": 0.0,
                "review_detail_delay_sec": 0.0,
            }
        else:
            review_options = {
                **review_options,
                "review_delay_sec": 0.0,
                "review_detail_delay_sec": 0.0,
            }

    records: List[Dict[str, Any]] = []
    used_keys: set[str] = set()
    include_table = bool(table_options.get("include_table", True))
    table_delay_sec = float(table_options.get("table_delay_sec", 0.0) or 0.0)
    include_menu = bool(menu_options.get("include_menu", True))
    include_menu_details = bool(menu_options.get("include_menu_details", True))
    menu_delay_sec = float(menu_options.get("menu_delay_sec", 0.0) or 0.0)
    menu_detail_delay_sec = float(
        menu_options.get("menu_detail_delay_sec", menu_delay_sec) or 0.0
    )
    use_store_url_fallback = bool(menu_options.get("use_store_url_fallback", True))
    max_menu_details = int(
        menu_options.get(
            "max_menu_details",
            menu_options.get("max_menu_items_per_store", 0) or 0,
        )
        or 0
    )
    include_ratings = bool(ratings_options.get("include_ratings", True))
    ratings_delay_sec = float(ratings_options.get("ratings_delay_sec", 0.0) or 0.0)
    include_store_images = bool(image_options.get("include_store_images", True))
    include_menu_images = bool(image_options.get("include_menu_images", True))
    image_delay_sec = float(image_options.get("image_delay_sec", 0.0) or 0.0)
    image_conf = load_image_config()
    max_store_images = int(image_conf.get("max_store_images", 0) or 0)
    max_menu_images = int(image_conf.get("max_menu_images", 0) or 0)
    menu_per_images = int(image_conf.get("menu_per_images", 0) or 0)

    def _filter_stores(stores: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        stores = _dedupe_store_urls(stores, allow_duplicates)
        raw_max_pages_norm = (
            raw_max_pages.strip().lower() if isinstance(raw_max_pages, str) else raw_max_pages
        )
        if max_pages > 0 and raw_max_pages_norm != "max":
            filtered: List[Dict[str, Any]] = []
            for store in stores:
                sources = store.get("sources", [])
                if not isinstance(sources, list) or not sources:
                    filtered.append(store)
                    continue
                matched = False
                for source in sources:
                    page = source.get("page")
                    if page is None:
                        continue
                    try:
                        if int(page) <= max_pages:
                            matched = True
                            break
                    except (TypeError, ValueError):
                        continue
                if matched:
                    filtered.append(store)
            stores = filtered
        if start_page > 1:
            filtered: List[Dict[str, Any]] = []
            for store in stores:
                sources = store.get("sources", [])
                if not isinstance(sources, list) or not sources:
                    filtered.append(store)
                    continue
                matched = False
                for source in sources:
                    page = source.get("page")
                    if page is None:
                        continue
                    try:
                        if int(page) >= start_page:
                            matched = True
                            break
                    except (TypeError, ValueError):
                        continue
                if matched:
                    filtered.append(store)
            stores = filtered
        return stores

    global_index = 0
    start_store_pending = start_store_id or ""

    def _build_store_entries(stores: List[Dict[str, Any]]) -> List[Tuple[int, Dict[str, Any], str]]:
        nonlocal global_index
        entries: List[Tuple[int, Dict[str, Any], str]] = []
        for item in stores:
            store_url = item.get("store_url")
            if not store_url:
                continue
            global_index += 1
            store_key = _resolve_store_key(item, used_keys, global_index)
            entries.append((global_index, item, store_key))
        return entries

    def _crawl_store(entry: Tuple[int, Dict[str, Any], str]) -> Dict[str, Any]:
        idx, item, store_key = entry
        store_url = item.get("store_url")
        store_dir = ensure_dir(output_dir / store_key)
        session = build_session()

        logger.info("[Tabelog] store fetch idx=%s url=%s", idx, store_url)
        try:
            store_html = fetch_html(session, store_url)
        except Exception as exc:  # pylint: disable=broad-except
            logger.warning("[Tabelog] store fetch failed idx=%s error=%s", idx, exc)
            return {
                "index": idx,
                "store_url": store_url,
                "store_key": store_key,
                "status": "failed",
                "error": str(exc),
            }

        if save_store_html:
            write_text(store_dir / "store.html", store_html)

        photo_list_url = None
        photo_list_html = None

        image_result = {
            "page_url": None,
            "image_urls": [],
            "items": [],
            "saved_files": [],
            "saved_count": 0,
        }
        if include_store_images and store_url and max_store_images != 0:
            if image_delay_sec > 0:
                time.sleep(image_delay_sec)
            store_name = item.get("name") or store_key
            photo_list_url = build_store_photo_list_url(store_url)
            if photo_list_url:
                logger.info("[Tabelog] photo list url=%s", photo_list_url)
                photo_list_html = fetch_html_or_none(session, photo_list_url)
                if photo_list_html and save_photo_list_html:
                    write_text(store_dir / "photos.html", photo_list_html)
            image_result = crawl_store_images(
                session=session,
                store_url=store_url,
                store_name=store_name,
                max_images=max_store_images,
                use_playwright=bool(image_options.get("use_playwright", True)),
                playwright_timeout_ms=int(image_options.get("playwright_timeout_ms", 20000) or 0),
                logger=logger,
            )

        ratings_url = None
        ratings_html = None
        if include_ratings and store_url:
            ratings_url = build_ratings_url(store_url)
            if ratings_url:
                logger.info("[Tabelog] ratings url=%s", ratings_url)
                if ratings_delay_sec > 0:
                    time.sleep(ratings_delay_sec)
                ratings_html = fetch_html_or_none(session, ratings_url)
                if ratings_html and save_ratings_html:
                    write_text(store_dir / "ratings.html", ratings_html)

        menu_url = None
        menu_html = None
        menu_party_url = None
        menu_party_html = None
        menu_drink_url = None
        menu_drink_html = None
        menu_party_detail_urls: List[str] = []
        menu_party_detail_htmls: List[str] = []
        menu_image_result = {
            "items": [],
            "saved_files": [],
            "saved_count": 0,
        }
        if include_menu and store_url:
            menu_urls = extract_menu_urls(
                store_html or "",
                store_url if use_store_url_fallback else None,
                use_store_url_fallback=use_store_url_fallback,
            )
            menu_url = menu_urls.get("food")
            menu_party_url = menu_urls.get("party")
            menu_drink_url = menu_urls.get("drink")

            if menu_url:
                logger.info("[Tabelog] menu url=%s", menu_url)
                if menu_delay_sec > 0:
                    time.sleep(menu_delay_sec)
                menu_html = fetch_html_or_none(session, menu_url)
                if menu_html and save_menu_html:
                    write_text(store_dir / "menu.html", menu_html)

            if menu_party_url:
                logger.info("[Tabelog] menu party url=%s", menu_party_url)
                if menu_delay_sec > 0:
                    time.sleep(menu_delay_sec)
                menu_party_html = fetch_html_or_none(session, menu_party_url)
                if menu_party_html and save_menu_html:
                    write_text(store_dir / "menu_party.html", menu_party_html)

            if menu_drink_url:
                logger.info("[Tabelog] menu drink url=%s", menu_drink_url)
                if menu_delay_sec > 0:
                    time.sleep(menu_delay_sec)
                menu_drink_html = fetch_html_or_none(session, menu_drink_url)
                if menu_drink_html and save_menu_html:
                    write_text(store_dir / "menu_drink.html", menu_drink_html)

            if include_menu_details and menu_party_html:
                menu_party_detail_urls = extract_party_detail_urls(
                    menu_party_html,
                    base_url=menu_party_url,
                )
                if max_menu_details > 0:
                    menu_party_detail_urls = menu_party_detail_urls[:max_menu_details]
                for detail_idx, detail_url in enumerate(menu_party_detail_urls, start=1):
                    if menu_detail_delay_sec > 0:
                        time.sleep(menu_detail_delay_sec)
                    logger.info(
                        "[Tabelog] menu party detail=%s url=%s",
                        detail_idx,
                        detail_url,
                    )
                    detail_html = fetch_html_or_none(session, detail_url)
                    if not detail_html:
                        continue
                    menu_party_detail_htmls.append(detail_html)
                    if save_menu_detail_html:
                        write_text(
                            store_dir / f"menu_party_detail_{detail_idx}.html",
                            detail_html,
                        )

            if include_menu_images and max_menu_images != 0:
                menu_image_items: List[Dict[str, Any]] = []
                if menu_party_detail_htmls:
                    for detail_html in menu_party_detail_htmls:
                        menu_image_items += extract_menu_image_items(detail_html, "party_detail")
                else:
                    if menu_party_html:
                        menu_image_items += extract_menu_image_items(menu_party_html, "party")
                    if menu_html:
                        menu_image_items += extract_menu_image_items(menu_html, "food")
                    if menu_drink_html:
                        menu_image_items += extract_menu_image_items(menu_drink_html, "drink")

                if menu_image_items:
                    if image_delay_sec > 0:
                        time.sleep(image_delay_sec)
                    store_name = item.get("name") or store_key
                    menu_image_result = download_menu_images(
                        session=session,
                        store_name=store_name,
                        image_items=menu_image_items,
                        max_images=max_menu_images,
                        per_item_limit=menu_per_images,
                        logger=logger,
                    )

        table_url = None
        table_html = None
        seat_info = None
        if include_table and store_url:
            table_url = build_table_url(store_url)
            if table_url:
                logger.info("[Tabelog] table url=%s", table_url)
                if table_delay_sec > 0:
                    time.sleep(table_delay_sec)
                table_html = fetch_html_or_none(session, table_url)
                if table_html and save_table_html:
                    write_text(store_dir / "table.html", table_html)
                if table_html:
                    seat_info = extract_seat_info(table_html)

        review_url, review_htmls, review_detail_htmls = _crawl_reviews(
            session,
            store_html,
            review_options,
            logger,
        )

        if save_review_html and review_htmls:
            for page_idx, review_html in enumerate(review_htmls, start=1):
                write_text(store_dir / f"reviews_{page_idx}.html", review_html)

        if save_review_detail_html and review_detail_htmls:
            for detail_idx, detail_html in enumerate(review_detail_htmls, start=1):
                write_text(store_dir / f"review_details_{detail_idx}.html", detail_html)

        record = {
            "index": idx,
            "store_url": store_url,
            "store_key": store_key,
            "ratings_url": ratings_url,
            "menu_url": menu_url,
            "menu_party_url": menu_party_url,
            "menu_drink_url": menu_drink_url,
            "menu_party_detail_urls": menu_party_detail_urls,
            "menu_image_items": menu_image_result.get("items"),
            "saved_menu_image_count": menu_image_result.get("saved_count"),
            "photo_list_url": photo_list_url,
            "saved_photo_list_html": bool(save_photo_list_html and photo_list_html),
            "store_image_page_url": image_result.get("page_url"),
            "store_image_urls": image_result.get("image_urls"),
            "store_image_items": image_result.get("items"),
            "saved_store_image_count": image_result.get("saved_count"),
            "table_url": table_url,
            "seat_info": seat_info,
            "review_url": review_url,
            "saved_store_html": bool(save_store_html and store_html),
            "saved_ratings_html": bool(save_ratings_html and ratings_html),
            "saved_menu_html": bool(save_menu_html and menu_html),
            "saved_menu_party_html": bool(save_menu_html and menu_party_html),
            "saved_menu_drink_html": bool(save_menu_html and menu_drink_html),
            "saved_menu_party_detail_html": bool(
                save_menu_detail_html and menu_party_detail_htmls
            ),
            "menu_party_detail_pages": len(menu_party_detail_htmls),
            "saved_table_html": bool(save_table_html and table_html),
            "saved_review_html": bool(save_review_html and review_htmls),
            "saved_review_detail_html": bool(save_review_detail_html and review_detail_htmls),
            "review_pages": len(review_htmls),
            "review_details": len(review_detail_htmls),
            "status": "ok",
        }

        if store_delay_sec > 0:
            time.sleep(store_delay_sec)
        return record

    total_input = 0
    for listup_path, listup in listup_payloads:
        stores = listup.get("stores", [])
        if not isinstance(stores, list):
            logger.warning("[Tabelog] list-up JSON missing stores list: %s", listup_path)
            continue
        total_input += len(stores)

        stores = _filter_stores(stores)

        if start_store_pending:
            start_index = None
            for idx, item in enumerate(stores):
                item_id = item.get("store_id")
                if item_id is not None and str(item_id) == start_store_pending:
                    start_index = idx
                    break
            if start_index is None:
                logger.info(
                    "[Tabelog] start_store_id not found in %s; skipping",
                    listup_path,
                )
                continue
            stores = stores[start_index:]
            start_store_pending = ""

        if args.max_stores and args.max_stores > 0:
            stores = stores[: args.max_stores]

        store_entries = _build_store_entries(stores)
        if concurrent_workers == 1:
            for entry in store_entries:
                records.append(_crawl_store(entry))
        else:
            logger.info("[Tabelog] concurrent_workers=%s listup=%s", concurrent_workers, listup_path)
            with ThreadPoolExecutor(max_workers=concurrent_workers) as executor:
                futures = {executor.submit(_crawl_store, entry): entry[0] for entry in store_entries}
                for future in as_completed(futures):
                    records.append(future.result())

    records.sort(key=lambda item: item.get("index", 0))

    summary = {
        "schema_version": "0.1",
        "generated_at": utc_now_iso(),
        "list_up_source": [str(path) for path in listup_paths],
        "counts": {
            "stores_input": total_input,
            "stores_crawled": len(records),
            "failed": sum(1 for item in records if item.get("status") == "failed"),
        },
        "records": records,
    }
    write_json(output_dir / "listup_crawl_manifest.json", summary)
    return summary


def _resolve_listup_paths(input_path: Path) -> List[Path]:
    path_str = str(input_path)
    paths: List[Path] = []
    if any(ch in path_str for ch in ("*", "?", "[")):
        paths = [Path(p) for p in glob.glob(path_str)]
    elif input_path.is_dir():
        paths = sorted(input_path.glob("*.json"))
    else:
        paths = [input_path]

    if not paths:
        return []

    area_files = [p for p in paths if re.search(r"_A\\d{6}\\.json$", p.name)]
    if area_files:
        return sorted(area_files)
    return sorted(paths)


def main() -> None:
    args = parse_args()
    crawl_from_listup(args)


if __name__ == "__main__":
    main()
