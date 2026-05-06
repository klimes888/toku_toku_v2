"""
Google Maps crawler entry point
Reads store names from tabelog JSON and crawls Google Maps sequentially
"""
import json
import os
import sys
import time
from pathlib import Path
from typing import List, Dict, Any

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent))

from google_crawler import crawl_google_maps
from parser import clean_google_data, save_cleaned_data


def load_config(config_path: str = "config.json") -> Dict[str, Any]:
    """
    Load configuration from JSON file
    """
    config_file = Path(__file__).parent / config_path

    with open(config_file, "r", encoding="utf-8") as f:
        return json.load(f)


def load_store_names(input_file: str) -> List[str]:
    """
    Load store names from tabelog JSON file
    """
    # Make path relative to project root
    project_root = Path(__file__).parent.parent.parent.parent
    input_path = project_root / input_file

    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Extract store names from all pages
    store_names = []
    for store in data.get("stores", []):
        name = store.get("name")
        if name:
            store_names.append(name)

    return store_names


def get_output_path(output_dir: str, index: int, store_name: str) -> Path:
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

    filename = f"{index:04d}_{safe_name}.json"
    return output_base / filename


def crawl_stores(config: Dict[str, Any]):
    """
    Main crawling function
    """
    # Load store names
    print(f"Loading stores from {config['input_file']}...")
    store_names = load_store_names(config["input_file"])
    print(f"Loaded {len(store_names)} stores")

    # Apply start/end filtering
    start = config.get("start", 0)
    end = config.get("end")

    if end is None:
        end = len(store_names)

    stores_to_crawl = store_names[start:end]
    print(f"Crawling stores {start} to {end-1} ({len(stores_to_crawl)} stores)")

    # Crawling parameters
    headless = config.get("headless", True)
    review_count = config.get("review_count", 10)
    delay_seconds = config.get("delay_seconds", 2.0)
    timeout_seconds = config.get("timeout_seconds", 30)

    print(f"Settings: headless={headless}, review_count={review_count}, delay={delay_seconds}s")
    print("-" * 80)

    # Crawl each store
    success_count = 0
    fail_count = 0

    for idx, store_name in enumerate(stores_to_crawl, start=start):
        print(f"\n[{idx+1}/{end}] Crawling: {store_name}")

        try:
            # Crawl Google Maps
            raw_data = crawl_google_maps(
                query=store_name,
                review_count=review_count,
                headless=headless,
                timeout_seconds=timeout_seconds
            )

            if raw_data is None:
                print(f"  ⚠ No results found for: {store_name}")
                fail_count += 1
                continue

            # Parse and clean data
            cleaned_data = clean_google_data(raw_data)

            # Save to file
            output_path = get_output_path(config["output_dir"], idx, store_name)
            save_cleaned_data(cleaned_data, str(output_path))

            print(f"  ✓ Saved to: {output_path.name}")
            print(f"    - URL: {cleaned_data.get('url')}")
            print(f"    - Reviews: {cleaned_data.get('review_count', 0)}")
            print(f"    - Popular times: {'Yes' if cleaned_data.get('popular_times') else 'No'}")

            success_count += 1

        except Exception as e:
            print(f"  ✗ Error: {e}")
            fail_count += 1

        # Delay between requests
        if idx < end - 1:  # Don't delay after last item
            time.sleep(delay_seconds)

    # Summary
    print("\n" + "=" * 80)
    print(f"Crawling complete!")
    print(f"  Success: {success_count}")
    print(f"  Failed: {fail_count}")
    print(f"  Total: {len(stores_to_crawl)}")
    print("=" * 80)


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
