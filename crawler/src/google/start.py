"""
Google Maps crawler entry point
Reads store names from tabelog JSON and crawls Google Maps sequentially
"""
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any

# Add src directories to path for imports
sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))

from common.fs import resolve_latest_dated_dir
from google_crawler import GoogleMapsCrawler
from parser import clean_google_data, save_cleaned_data
from logger import CrawlerLogger


def load_config(config_path: str = "config.json") -> Dict[str, Any]:
    """
    Load configuration from JSON file
    """
    config_file = Path(__file__).parent / config_path

    with open(config_file, "r", encoding="utf-8") as f:
        return json.load(f)


def load_stores_data(input_file: str) -> List[Dict[str, Any]]:
    """
    Load store data from tabelog JSON file
    Returns list of dicts with name and google_url
    """
    # Make path relative to project root
    project_root = Path(__file__).parent.parent.parent.parent
    input_path = resolve_latest_listup_file(project_root / input_file)

    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Extract store data
    stores = []
    for store in data.get("stores", []):
        name = store.get("name")
        google_url = store.get("google_url")
        tabelog_store_id = store.get("store_id")
        list_area_code = resolve_list_area_code(store)

        if name:
            stores.append({
                "name": name,
                "google_url": google_url,  # May be None
                "tabelog_store_id": tabelog_store_id,
                "list_area_code": list_area_code,
            })

    return stores


def get_output_path(
    output_dir: str,
    index: int,
    store_name: str,
    tabelog_store_id: Any = None,
    list_area_code: Any = None,
) -> Path:
    """
    Generate output file path for a store
    """
    project_root = Path(__file__).parent.parent.parent.parent
    output_base = project_root / output_dir

    # Create output directory if it doesn't exist
    output_base.mkdir(parents=True, exist_ok=True)

    # Sanitize store name for filename
    safe_name = "".join(c if c.isalnum() or c in (' ', '_', '-') else '_' for c in store_name)
    safe_name = safe_name.strip()[:50]  # Limit length

    if list_area_code and tabelog_store_id:
        filename = f"{list_area_code}_store_{tabelog_store_id}.json"
    elif tabelog_store_id:
        filename = f"store_{tabelog_store_id}.json"
    else:
        filename = f"{index:04d}_{safe_name}.json"
    return output_base / filename


def resolve_latest_listup_file(input_path: Path) -> Path:
    if input_path.exists():
        return input_path

    latest_run_dir = resolve_latest_dated_dir(input_path.parent)
    if latest_run_dir is None:
        return input_path

    candidate = latest_run_dir / input_path.name
    return candidate if candidate.exists() else input_path


def resolve_list_area_code(store: Dict[str, Any]) -> Any:
    value = store.get("list_area_code")
    if value:
        return value

    sources = store.get("sources")
    if isinstance(sources, list):
        for source in sources:
            if not isinstance(source, dict):
                continue
            base_key = source.get("base_key")
            if base_key:
                return base_key

    return None


def crawl_stores(config: Dict[str, Any]):
    """
    Main crawling function
    """
    project_root = Path(__file__).parent.parent.parent.parent
    output_root = project_root / config.get("output_dir", "crawler/outputs/google_crawler")
    run_dir = output_root / datetime.now().strftime("%Y%m%d_%H%M%S")

    # Setup logger
    log_dir = run_dir / "logs"
    logger = CrawlerLogger(str(log_dir), log_level=config.get("log_level", "INFO"))

    # Log configuration
    logger.set_config(config)
    logger.info(f"Run output directory: {run_dir}")

    # Load stores data
    logger.info(f"Loading stores from {config['input_file']}...")
    stores_data = load_stores_data(config["input_file"])
    logger.info(f"Loaded {len(stores_data)} stores")

    # Apply start/end filtering
    start = config.get("start", 0)
    end = config.get("end")

    if end is None:
        end = len(stores_data)

    stores_to_crawl = stores_data[start:end]
    logger.info(f"Crawling stores {start} to {end-1} ({len(stores_to_crawl)} stores)")

    # Crawling parameters
    headless = config.get("headless", False)
    review_count = config.get("review_count", 10)
    review_scroll_attempts = config.get("review_scroll_attempts", 15)
    review_min_growth_attempts = int(config.get("review_min_growth_attempts", 2) or 2)
    review_stop_when_stalled = bool(config.get("review_stop_when_stalled", True))
    image_config = config.get("image", {}) or {}
    image_max_count = int(image_config.get("max_store_images", 0) or 0)
    profile_dir = project_root / config.get(
        "profile_dir",
        "crawler/outputs/google_crawler/profile/google-maps",
    )
    delay_seconds = config.get("delay_seconds", 2.0)
    timeout_seconds = config.get("timeout_seconds", 30)

    logger.info(
        "Settings: "
        f"headless={headless}, "
        f"review_count={review_count}, "
        f"review_scroll_attempts={review_scroll_attempts}, "
        f"review_min_growth_attempts={review_min_growth_attempts}, "
        f"review_stop_when_stalled={review_stop_when_stalled}, "
        f"image_max_count={image_max_count}, "
        f"profile_dir={profile_dir}, "
        f"delay={delay_seconds}s"
    )
    logger.info("=" * 80)

    # Crawl each store using context manager
    with GoogleMapsCrawler(
        headless=headless,
        timeout_seconds=timeout_seconds,
        review_scroll_attempts=review_scroll_attempts,
        review_min_growth_attempts=review_min_growth_attempts,
        review_stop_when_stalled=review_stop_when_stalled,
        image_max_count=image_max_count,
        profile_dir=str(profile_dir),
        logger=logger,
    ) as crawler:
        for idx, store_data in enumerate(stores_to_crawl, start=start):
            store_name = store_data["name"]
            google_url = store_data.get("google_url")
            tabelog_store_id = store_data.get("tabelog_store_id")
            list_area_code = store_data.get("list_area_code")
            store_started_at = datetime.now()
            store_started_perf = time.perf_counter()

            logger.log_store_start(idx, store_name, end)

            place_url = None
            try:
                # Use google_url if available, otherwise search by name
                lookup_started = time.perf_counter()
                if google_url:
                    logger.info(f"  → Using provided Google URL: {google_url}")
                    place_url = crawler.navigate_to_url(google_url)
                else:
                    logger.info(f"  → No Google URL provided, searching by name")
                    place_url = crawler.search_place(store_name)
                logger.log_timing("store_lookup", time.perf_counter() - lookup_started)

                if not place_url:
                    logger.log_store_not_found(idx, store_name)
                    continue

                # Log the place URL found
                logger.info(f"  → Place URL: {place_url}")

                # Crawl place data (already on the page, no need to navigate again)
                crawl_started = time.perf_counter()
                raw_data = crawler.crawl_place(place_url, review_count=review_count, already_on_page=True)
                logger.log_timing("crawl_place_total", time.perf_counter() - crawl_started)
                raw_data["query"] = store_name
                raw_data["tabelog_store_id"] = tabelog_store_id
                raw_data["store_ref"] = {
                    "store_id": tabelog_store_id,
                    "tabelog_store_id": tabelog_store_id,
                    "list_area_code": list_area_code,
                }
                logger.debug(
                    "  Raw extraction summary: "
                    f"popular_times={'found' if raw_data.get('popular_times') else 'missing'}, "
                    f"review_fragments={len(raw_data.get('reviews', []))}, "
                    f"image_urls={len(raw_data.get('image_urls', []))}"
                )

                # Parse and clean data
                parse_started = time.perf_counter()
                cleaned_data = clean_google_data(raw_data)
                logger.log_timing("clean_google_data", time.perf_counter() - parse_started)
                logger.debug(
                    "  Cleaned parse summary: "
                    f"popular_times={'found' if cleaned_data.get('popular_times') else 'missing'}, "
                    f"reviews={len(cleaned_data.get('reviews', []))}"
                )

                # Save to file
                save_started = time.perf_counter()
                output_path = get_output_path(
                    str(run_dir.relative_to(project_root)),
                    idx,
                    store_name,
                    tabelog_store_id=tabelog_store_id,
                    list_area_code=list_area_code,
                )
                save_cleaned_data(cleaned_data, str(output_path))
                logger.log_timing("save_cleaned_data", time.perf_counter() - save_started)

                # Log success
                logger.log_store_success(
                    idx,
                    store_name,
                    cleaned_data.get('url'),
                    cleaned_data.get('review_count', 0),
                    bool(cleaned_data.get('popular_times')),
                    output_path.name
                )

            except Exception as e:
                logger.log_exception(idx, store_name, e)
                # Log URL in exception case if available
                if place_url:
                    logger.debug(f"  Failed URL: {place_url}")
            finally:
                logger.log_store_finished(
                    store_name,
                    store_started_at,
                    time.perf_counter() - store_started_perf,
                )

            # Delay between requests
            if idx < end - 1:  # Don't delay after last item
                time.sleep(delay_seconds)

    # Finalize logging
    logger.finalize()


def main():
    """
    Entry point
    """
    # Check if custom config path is provided
    config_path = sys.argv[1] if len(sys.argv) > 1 else "config.json"

    print("=" * 80)
    print("Google Maps Crawler")
    print("=" * 80)

    # Load config
    config = load_config(config_path)
    print(f"Config loaded from: {config_path}")

    # Start crawling
    crawl_stores(config)


if __name__ == "__main__":
    main()
