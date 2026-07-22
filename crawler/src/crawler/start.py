from __future__ import annotations

import argparse
import hashlib
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[2]))

from v2.crawler.google.helpers import (  # noqa: E402
    build_logger,
    build_session,
    load_json,
    merge_dict,
    resolve_output_paths,
    slugify,
    utc_now_iso,
    write_json,
    write_text,
)
from v2.crawler.google.place import (  # noqa: E402
    build_google_record,
    extract_google_es5_url,
    extract_google_preview_url,
    fetch_place_html,
    fetch_place_html_playwright,
    is_google_maps_shell_html,
)
from v2.crawler.google.info import fetch_google_info  # noqa: E402
from v2.crawler.google.reviews import fetch_google_reviews  # noqa: E402
from v2.crawler.google.search import (  # noqa: E402
    build_search_url,
    extract_place_urls,
    fetch_search_html,
    fetch_search_html_playwright,
)
from v2.crawler.tabelog.tabelog_crawler import crawl_tabelog_for_place  # noqa: E402
from v2.crawler.tabelog.menu_extractor import extract_menu_image_items  # noqa: E402
from v2.crawler.tabelog.image_crawler import (
    build_store_photo_list_url,
    crawl_store_images,
    download_menu_images,
)  # noqa: E402


def config_path(relative_path: str) -> Path:
    return Path(__file__).resolve().parents[1] / relative_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="v2 Crawling pipeline: Google Maps -> matched Tabelog HTML"
    )
    parser.add_argument(
        "--common-config",
        default=str(config_path("configs/common.config.json")),
        help="Common config path",
    )
    parser.add_argument(
        "--google-config",
        default=str(config_path("configs/google/config.json")),
        help="Google config path",
    )
    parser.add_argument(
        "--tabelog-config",
        default=str(config_path("configs/tabelog/config.json")),
        help="Tabelog config path",
    )
    parser.add_argument(
        "--max-places",
        type=int,
        default=None,
        help="Override max places from config",
    )
    parser.add_argument(
        "--delay-sec",
        type=float,
        default=1.0,
        help="Delay between place crawls",
    )
    return parser.parse_args()


def build_runtime_config(args: argparse.Namespace) -> Dict[str, Any]:
    common_conf = load_json(Path(args.common_config))
    google_conf = load_json(Path(args.google_config))
    tabelog_conf = load_json(Path(args.tabelog_config))

    return {
        "common": common_conf,
        "google": merge_dict(common_conf, google_conf),
        "tabelog": merge_dict(common_conf, tabelog_conf),
    }


def resolve_max_places(config: Dict[str, Any], cli_override: Optional[int]) -> int:
    if cli_override and cli_override > 0:
        return cli_override

    search_max = config.get("search", {}).get("max_places")
    crawl_max = config.get("crawl", {}).get("max_places")

    for value in (crawl_max, search_max):
        if isinstance(value, str) and value.lower().strip() == "max":
            continue
        if isinstance(value, int) and value > 0:
            return value

    return 10


def _filter_review_tab_labels(labels: List[str]) -> List[str]:
    keep = []
    for label in labels:
        if not label:
            continue
        normalized = label.strip().lower()
        if any(token in normalized for token in ("クチコミ", "口コミ", "レビュー", "reviews")):
            keep.append(label)
    return keep


def collect_google_place_urls(
    session,
    google_config: Dict[str, Any],
    output_dir: Path,
    logger,
    max_places: int,
) -> List[str]:
    search_conf = google_config.get("search", {})
    pagination = search_conf.get("pagination", {})
    start_page = max(1, int(pagination.get("start_page", 1)))
    max_pages = max(1, int(pagination.get("max_pages", 1)))

    save_search_html = bool(google_config.get("output", {}).get("save_search_html", True))
    scroll_conf = google_config.get("search_scroll", {}) or {}
    use_playwright = bool(scroll_conf.get("use_playwright", True))
    timeout_sec = int(scroll_conf.get("timeout_sec", 30))

    place_urls: List[str] = []
    seen = set()

    for page_no in range(start_page, start_page + max_pages):
        page_index = (page_no - 1) * int(pagination.get("results_per_page", 20))
        search_url = build_search_url(search_conf, page_index)
        logger.info("[Google] search crawl: page=%s url=%s", page_no, search_url)

        html = ""
        fetch_source = "requests"
        if use_playwright:
            try:
                html = fetch_search_html_playwright(
                    url=search_url,
                    timeout_ms=max(timeout_sec, 10) * 1000,
                    scroll_count=int(scroll_conf.get("scroll_count", 6)),
                    scroll_delay_sec=float(scroll_conf.get("scroll_delay_sec", 1.0)),
                    scroll_until_stable=bool(scroll_conf.get("scroll_until_stable", True)),
                    stable_rounds=int(scroll_conf.get("stable_rounds", 2)),
                    max_scroll_rounds=int(scroll_conf.get("max_scroll_rounds", 30)),
                )
                fetch_source = "playwright"
            except Exception as exc:  # pylint: disable=broad-except
                logger.warning("[Google] playwright fetch failed, fallback to requests: %s", exc)

        if not html:
            try:
                html = fetch_search_html(session, search_url, timeout_sec=timeout_sec)
                fetch_source = "requests"
            except Exception as exc:  # pylint: disable=broad-except
                logger.warning("[Google] search page failed: %s", exc)
                continue

        if save_search_html:
            write_text(output_dir / f"search_page_{page_no}.html", html)

        extracted = extract_place_urls(html)
        logger.info(
            "[Google] page=%s extracted_places=%s source=%s",
            page_no,
            len(extracted),
            fetch_source,
        )
        for place_url in extracted:
            if place_url in seen:
                continue
            seen.add(place_url)
            place_urls.append(place_url)
            if len(place_urls) >= max_places:
                return place_urls

    if not place_urls:
        logger.warning(
            "[Google] no place URL extracted. Check Playwright install/chromium and selector strategy."
        )

    return place_urls


def crawl_pipeline(args: argparse.Namespace) -> Dict[str, Any]:
    runtime_conf = build_runtime_config(args)
    common_conf = runtime_conf["common"]
    google_conf = runtime_conf["google"]
    tabelog_conf = runtime_conf["tabelog"]

    outputs = resolve_output_paths(common_conf)
    logger = build_logger(
        outputs.logs_dir,
        level=google_conf.get("logging", {}).get("level", "INFO"),
    )

    session = build_session()
    max_places = resolve_max_places(google_conf, args.max_places)
    menu_options = tabelog_conf.get("menu_options", {}) or {}
    include_menu = bool(menu_options.get("include_menu", True))
    ratings_options = tabelog_conf.get("ratings_options", {}) or {}
    table_options = tabelog_conf.get("table_options", {}) or {}
    image_options = tabelog_conf.get("image_options", {}) or {}
    review_options = tabelog_conf.get("review_options", {}) or {}
    google_review_options = google_conf.get("review_options", {}) or {}
    google_info_options = google_conf.get("info_options", {}) or {}
    google_review_scroll = google_conf.get("review_scroll", {}) or {}
    google_tab_labels = google_conf.get("tab_labels", []) or []
    google_review_tab_labels = google_conf.get("review_tab_labels", []) or google_tab_labels
    google_info_tab_labels = google_conf.get("info_tab_labels", []) or google_tab_labels

    logger.info("Crawling started (max_places=%s)", max_places)

    include_all_images = bool(image_options.get("is_include_images", True))
    include_store_images = include_all_images and bool(
        image_options.get("include_store_images", True)
    )
    include_menu_images = include_all_images and bool(
        image_options.get("include_menu_images", True)
    )
    image_delay_sec = float(image_options.get("image_delay_sec", 0.0) or 0.0)
    max_store_images = int(image_options.get("max_store_images", 0) or 0)
    max_menu_images = int(image_options.get("max_menu_images", 0) or 0)
    menu_per_images = int(image_options.get("menu_per_images", 0) or 0)

    google_urls = collect_google_place_urls(
        session=session,
        google_config=google_conf,
        output_dir=outputs.google_dir,
        logger=logger,
        max_places=max_places,
    )

    run_id = hashlib.md5(f"{utc_now_iso()}-{len(google_urls)}".encode("utf-8")).hexdigest()[:10]

    records: List[Dict[str, Any]] = []
    query = google_conf.get("search", {}).get("query", "")
    output_conf = google_conf.get("output", {}) or {}
    save_place_html = bool(output_conf.get("save_place_html", True))
    save_place_preview = bool(output_conf.get("save_place_preview", True))
    save_place_es5 = bool(output_conf.get("save_place_es5", True))
    save_google_reviews_html = bool(output_conf.get("save_reviews_html", True))
    save_google_reviews_json = bool(output_conf.get("save_reviews_json", True))
    save_google_info_html = bool(output_conf.get("save_info_html", True))
    place_fetch = google_conf.get("place_fetch", {}) or {}
    place_use_playwright = bool(place_fetch.get("use_playwright", True))
    place_fallback_requests = bool(place_fetch.get("fallback_to_requests", True))
    place_timeout_sec = int(place_fetch.get("timeout_sec", 35))
    place_wait_selector = place_fetch.get("wait_selector") or "h1, div[role='heading'][aria-level='1']"
    place_post_wait_ms = int(place_fetch.get("post_load_wait_ms", 1500))
    save_tabelog_store_html = bool(tabelog_conf.get("output", {}).get("save_store_html", True))
    save_tabelog_list_html = bool(tabelog_conf.get("output", {}).get("save_list_html", True))
    save_tabelog_menu_html = bool(tabelog_conf.get("output", {}).get("save_menu_html", True))
    save_tabelog_menu_detail_html = bool(
        tabelog_conf.get("output", {}).get("save_menu_detail_html", save_tabelog_menu_html)
    )
    save_tabelog_table_html = bool(tabelog_conf.get("output", {}).get("save_table_html", True))
    save_tabelog_ratings_html = bool(
        tabelog_conf.get("output", {}).get("save_ratings_html", True)
    )
    save_tabelog_photo_list_html = bool(
        tabelog_conf.get("output", {}).get("save_photo_list_html", True)
    )

    for idx, place_url in enumerate(google_urls, start=1):
        try:
            logger.info("[Google] place fetch start idx=%s url=%s", idx, place_url)
            google_html = ""
            fetch_source = "requests"
            if place_use_playwright:
                try:
                    google_html = fetch_place_html_playwright(
                        place_url=place_url,
                        timeout_ms=max(place_timeout_sec, 10) * 1000,
                        wait_selector=place_wait_selector,
                        post_load_wait_ms=place_post_wait_ms,
                    )
                    fetch_source = "playwright"
                except Exception as exc:  # pylint: disable=broad-except
                    logger.warning(
                        "[Google] place playwright fetch failed, fallback to requests: %s",
                        exc,
                    )

            if not google_html and place_fallback_requests:
                logger.info("[Google] place requests fetch idx=%s url=%s", idx, place_url)
                google_html = fetch_place_html(session, place_url, timeout_sec=place_timeout_sec)
                fetch_source = "requests"

            preview_url = extract_google_preview_url(google_html)
            es5_url = extract_google_es5_url(google_html)
            preview_payload = None
            es5_html = None

            if preview_url:
                logger.info("[Google] place preview fetch idx=%s url=%s", idx, preview_url)
                try:
                    preview_payload = fetch_place_html(
                        session, preview_url, timeout_sec=place_timeout_sec
                    )
                except Exception as exc:  # pylint: disable=broad-except
                    logger.warning("[Google] preview fetch failed: %s", exc)

            if es5_url:
                logger.info("[Google] place es5 fetch idx=%s url=%s", idx, es5_url)
                try:
                    es5_html = fetch_place_html(session, es5_url, timeout_sec=place_timeout_sec)
                except Exception as exc:  # pylint: disable=broad-except
                    logger.warning("[Google] es5 fetch failed: %s", exc)

            if is_google_maps_shell_html(google_html) and es5_html:
                if not is_google_maps_shell_html(es5_html):
                    google_html = es5_html
                    fetch_source = f"{fetch_source}+es5"

            google_meta = build_google_record(place_url, google_html, query=query, page_number=idx)
            google_meta["fetch_source"] = fetch_source
            google_meta["preview_url"] = preview_url
            google_meta["es5_url"] = es5_url
            google_meta["shell_html"] = is_google_maps_shell_html(google_html)
            logger.info(
                "[Google] place fetch done idx=%s source=%s bytes=%s preview=%s es5=%s shell=%s",
                idx,
                fetch_source,
                len(google_html or ""),
                "yes" if preview_payload else "no",
                "yes" if es5_html else "no",
                google_meta["shell_html"],
            )
            place_name = google_meta.get("place_name") or f"place_{idx}"
            slug = f"{idx:03d}_{slugify(place_name)}"
            store_dir_name = slugify(place_name, max_length=120)
            tabelog_store_dir = outputs.tabelog_dir / store_dir_name

            if save_place_html:
                write_text(outputs.google_dir / f"{slug}.google.html", google_html)
            if save_place_preview and preview_payload:
                write_text(outputs.google_dir / f"{slug}.google.preview.txt", preview_payload)
            if save_place_es5 and es5_html:
                write_text(outputs.google_dir / f"{slug}.google.es5.html", es5_html)

            google_info_html = None
            if bool(google_info_options.get("include_info", True)):
                google_info_html, _google_info_payload = fetch_google_info(
                    place_url=place_url,
                    html=google_html,
                    tab_labels=google_info_tab_labels,
                    timeout_ms=max(place_timeout_sec, 10) * 1000,
                    locale="ja-JP",
                )

            if save_google_info_html and google_info_html:
                write_text(outputs.google_dir / f"{slug}.google.info.html", google_info_html)

            google_reviews = []
            google_reviews_html = None
            if bool(google_review_options.get("include_reviews", False)):
                try:
                    logger.info("[Google] reviews crawl start idx=%s name=%s", idx, place_name)
                    google_reviews_html, google_reviews = fetch_google_reviews(
                        place_url=place_url,
                        tab_labels=_filter_review_tab_labels(google_review_tab_labels),
                        max_reviews=int(google_review_scroll.get("max_reviews_per_place", 50) or 0),
                        scroll_count=int(google_review_scroll.get("scroll_count", 6) or 0),
                        scroll_delay_sec=float(
                            google_review_scroll.get("scroll_delay_sec", 1.0) or 0.0
                        ),
                        expand_truncated_reviews=bool(
                            google_review_scroll.get("expand_truncated_reviews", True)
                        ),
                        timeout_ms=max(place_timeout_sec, 10) * 1000,
                        locale="ja-JP",
                        session=session,
                        preview_payload=preview_payload,
                    )
                    logger.info(
                        "[Google] reviews crawl done idx=%s reviews=%s",
                        idx,
                        len(google_reviews),
                    )
                except Exception as exc:  # pylint: disable=broad-except
                    logger.warning("[Google] reviews crawl failed idx=%s error=%s", idx, exc)

            if save_google_reviews_html and google_reviews_html:
                write_text(
                    outputs.google_dir / f"{slug}.google.reviews.html", google_reviews_html
                )
            if save_google_reviews_json and google_reviews:
                write_json(
                    outputs.google_dir / f"{slug}.google.reviews.json",
                    {
                        "source": "google",
                        "place_url": place_url,
                        "place_name": place_name,
                        "review_count": len(google_reviews),
                        "reviews": google_reviews,
                    },
                )

            logger.info("[Tabelog] crawl start idx=%s name=%s", idx, place_name)
            tabelog_result = crawl_tabelog_for_place(
                session=session,
                place_name=google_meta.get("place_name"),
                google_place_html=google_html,
                include_menu=include_menu,
                menu_options=menu_options,
                ratings_options=ratings_options,
                table_options=table_options,
                search_hint=query,
                review_options=review_options,
                logger=logger,
            )

            photo_list_url = None
            photo_list_html = None

            image_result = {
                "page_url": None,
                "image_urls": [],
                "items": [],
                "saved_files": [],
                "saved_count": 0,
            }
            if include_store_images and tabelog_result.store_url and max_store_images != 0:
                if image_delay_sec > 0:
                    time.sleep(image_delay_sec)
                photo_list_url = build_store_photo_list_url(tabelog_result.store_url)
                if photo_list_url:
                    logger.info("[Tabelog] photo list url=%s", photo_list_url)
                    photo_list_html = fetch_html_or_none(session, photo_list_url)
                    if photo_list_html and save_tabelog_photo_list_html:
                        write_text(tabelog_store_dir / "photos.html", photo_list_html)
                image_result = crawl_store_images(
                    session=session,
                    store_url=tabelog_result.store_url,
                    store_name=place_name,
                    max_images=max_store_images,
                    use_playwright=bool(image_options.get("use_playwright", True)),
                    playwright_timeout_ms=int(
                        image_options.get("playwright_timeout_ms", 20000) or 0
                    ),
                    logger=logger,
                )

            if save_tabelog_list_html and tabelog_result.search_html:
                write_text(tabelog_store_dir / "search.html", tabelog_result.search_html)

            if save_tabelog_store_html and tabelog_result.store_html:
                write_text(tabelog_store_dir / "store.html", tabelog_result.store_html)

            if save_tabelog_menu_html and tabelog_result.menu_html:
                write_text(tabelog_store_dir / "menu.html", tabelog_result.menu_html)

            if save_tabelog_menu_html and tabelog_result.menu_party_html:
                write_text(tabelog_store_dir / "menu_party.html", tabelog_result.menu_party_html)

            if save_tabelog_menu_html and tabelog_result.menu_drink_html:
                write_text(tabelog_store_dir / "menu_drink.html", tabelog_result.menu_drink_html)

            if save_tabelog_menu_detail_html and tabelog_result.menu_party_detail_htmls:
                for idx, detail_html in enumerate(
                    tabelog_result.menu_party_detail_htmls, start=1
                ):
                    write_text(
                        tabelog_store_dir / f"menu_party_detail_{idx}.html",
                        detail_html,
                    )

            menu_image_result = {
                "items": [],
                "saved_files": [],
                "saved_count": 0,
            }
            if include_menu_images and max_menu_images != 0:
                menu_image_items: List[Dict[str, Any]] = []
                if tabelog_result.menu_party_detail_htmls:
                    for detail_html in tabelog_result.menu_party_detail_htmls:
                        menu_image_items += extract_menu_image_items(
                            detail_html, "party_detail"
                        )
                else:
                    if tabelog_result.menu_party_html:
                        menu_image_items += extract_menu_image_items(
                            tabelog_result.menu_party_html, "party"
                        )
                    if tabelog_result.menu_html:
                        menu_image_items += extract_menu_image_items(
                            tabelog_result.menu_html, "food"
                        )
                    if tabelog_result.menu_drink_html:
                        menu_image_items += extract_menu_image_items(
                            tabelog_result.menu_drink_html, "drink"
                        )

                if menu_image_items:
                    if image_delay_sec > 0:
                        time.sleep(image_delay_sec)
                    menu_image_result = download_menu_images(
                        session=session,
                        store_name=place_name,
                        image_items=menu_image_items,
                        max_images=max_menu_images,
                        per_item_limit=menu_per_images,
                        logger=logger,
                    )

            if save_tabelog_ratings_html and tabelog_result.ratings_html:
                write_text(tabelog_store_dir / "ratings.html", tabelog_result.ratings_html)

            if save_tabelog_table_html and tabelog_result.table_html:
                write_text(tabelog_store_dir / "table.html", tabelog_result.table_html)

            if tabelog_result.review_htmls:
                for idx, review_html in enumerate(tabelog_result.review_htmls, start=1):
                    write_text(tabelog_store_dir / f"reviews_{idx}.html", review_html)
            if tabelog_result.review_detail_htmls:
                for idx, review_html in enumerate(tabelog_result.review_detail_htmls, start=1):
                    write_text(tabelog_store_dir / f"review_details_{idx}.html", review_html)

            records.append(
                {
                    "index": idx,
                    "google": {
                        **google_meta,
                        "saved_place_html": save_place_html,
                        "saved_info_html": bool(save_google_info_html and google_info_html),
                        "saved_info_json": False,
                        "saved_reviews_html": bool(
                            save_google_reviews_html and google_reviews_html
                        ),
                        "saved_reviews_json": bool(
                            save_google_reviews_json and google_reviews
                        ),
                        "review_count": len(google_reviews),
                    },
                    "tabelog": {
                        "search_url": tabelog_result.search_url,
                        "store_url": tabelog_result.store_url,
                        "menu_url": tabelog_result.menu_url,
                        "menu_party_url": tabelog_result.menu_party_url,
                        "menu_drink_url": tabelog_result.menu_drink_url,
                        "menu_party_detail_urls": tabelog_result.menu_party_detail_urls or [],
                        "ratings_url": tabelog_result.ratings_url,
                        "photo_list_url": photo_list_url,
                        "saved_photo_list_html": bool(
                            save_tabelog_photo_list_html and photo_list_html
                        ),
                        "store_image_page_url": image_result.get("page_url"),
                        "store_image_urls": image_result.get("image_urls"),
                        "store_image_items": image_result.get("items"),
                        "saved_store_image_count": image_result.get("saved_count"),
                        "menu_image_items": menu_image_result.get("items"),
                        "saved_menu_image_count": menu_image_result.get("saved_count"),
                        "table_url": tabelog_result.table_url,
                        "seat_info": tabelog_result.seat_info,
                        "matched": bool(tabelog_result.store_html),
                        "saved_search_html": bool(save_tabelog_list_html and tabelog_result.search_html),
                        "saved_store_html": bool(save_tabelog_store_html and tabelog_result.store_html),
                        "saved_menu_html": bool(save_tabelog_menu_html and tabelog_result.menu_html),
                        "saved_menu_party_html": bool(
                            save_tabelog_menu_html and tabelog_result.menu_party_html
                        ),
                        "saved_menu_drink_html": bool(
                            save_tabelog_menu_html and tabelog_result.menu_drink_html
                        ),
                        "saved_menu_party_detail_html": bool(
                            save_tabelog_menu_detail_html
                            and tabelog_result.menu_party_detail_htmls
                        ),
                        "menu_party_detail_pages": len(
                            tabelog_result.menu_party_detail_htmls or []
                        ),
                        "saved_ratings_html": bool(
                            save_tabelog_ratings_html and tabelog_result.ratings_html
                        ),
                        "saved_table_html": bool(save_tabelog_table_html and tabelog_result.table_html),
                        "review_url": tabelog_result.review_url,
                        "saved_review_html": bool(tabelog_result.review_htmls),
                        "saved_review_detail_html": bool(tabelog_result.review_detail_htmls),
                    },
                    "status": "ok",
                }
            )
            logger.info(
                "[%s/%s] %s -> %s",
                idx,
                len(google_urls),
                google_meta.get("place_name") or place_url,
                tabelog_result.store_url or "NO_MATCH",
            )

        except Exception as exc:  # pylint: disable=broad-except
            logger.warning("[%s/%s] failed: %s (%s)", idx, len(google_urls), place_url, exc)
            records.append(
                {
                    "index": idx,
                    "google": {"place_url": place_url},
                    "tabelog": {"matched": False},
                    "status": "failed",
                    "error": str(exc),
                }
            )

        time.sleep(max(args.delay_sec, 0.0))

    summary = {
        "run_id": run_id,
        "started_at": utc_now_iso(),
        "config": {
            "common": args.common_config,
            "google": args.google_config,
            "tabelog": args.tabelog_config,
            "max_places": max_places,
        },
        "counts": {
            "google_places": len(google_urls),
            "matched_tabelog": sum(1 for item in records if item.get("tabelog", {}).get("matched")),
            "failed": sum(1 for item in records if item.get("status") == "failed"),
        },
        "records": records,
    }

    manifest_dir = outputs.root / "manifest"
    write_json(manifest_dir / f"crawl_manifest_{run_id}.json", summary)
    write_json(manifest_dir / "crawl_manifest_latest.json", summary)

    logger.info(
        "Crawling completed. google=%s tabelog_matched=%s failed=%s",
        summary["counts"]["google_places"],
        summary["counts"]["matched_tabelog"],
        summary["counts"]["failed"],
    )

    return summary


def main() -> None:
    args = parse_args()
    crawl_pipeline(args)


if __name__ == "__main__":
    main()
