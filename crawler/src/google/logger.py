"""
Logging utility for Google Maps crawler
"""
import json
import logging
from pathlib import Path
from datetime import datetime
from typing import Optional, Dict, Any


class CrawlerLogger:
    """
    Logger for Google Maps crawler with both file and console output
    """

    def __init__(self, log_dir: str, log_level: str = "INFO"):
        self.log_dir = Path(log_dir)
        self.log_dir.mkdir(parents=True, exist_ok=True)

        # Create timestamped log file
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.log_file = self.log_dir / f"crawl_{timestamp}.log"
        self.json_log_file = self.log_dir / f"crawl_{timestamp}.json"

        # Setup Python logger
        self.logger = logging.getLogger("google_maps_crawler")
        # Keep the logger itself open to DEBUG so file logging can always capture
        # diagnostic detail even when console output is configured at INFO.
        self.logger.setLevel(logging.DEBUG)

        # Remove existing handlers
        self.logger.handlers = []

        # File handler
        file_handler = logging.FileHandler(self.log_file, encoding="utf-8")
        file_handler.setLevel(logging.DEBUG)
        file_formatter = logging.Formatter(
            '%(asctime)s - %(levelname)s - %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        file_handler.setFormatter(file_formatter)
        self.logger.addHandler(file_handler)

        # Console handler
        console_handler = logging.StreamHandler()
        console_handler.setLevel(getattr(logging, log_level.upper()))
        console_formatter = logging.Formatter('%(message)s')
        console_handler.setFormatter(console_formatter)
        self.logger.addHandler(console_handler)

        # JSON log data
        self.json_log = {
            "start_time": datetime.now().isoformat(),
            "end_time": None,
            "config": {},
            "summary": {
                "total": 0,
                "success": 0,
                "failed": 0
            },
            "stores": []
        }

    def info(self, message: str):
        """Log info message"""
        self.logger.info(message)

    def warning(self, message: str):
        """Log warning message"""
        self.logger.warning(message)

    def error(self, message: str):
        """Log error message"""
        self.logger.error(message)

    def debug(self, message: str):
        """Log debug message"""
        self.logger.debug(message)

    def set_config(self, config: Dict[str, Any]):
        """Store configuration in JSON log"""
        self.json_log["config"] = config

    def log_store_start(self, index: int, store_name: str, total: int):
        """Log when starting to crawl a store"""
        started_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        msg = f"[{index+1}/{total}] Crawling: {store_name}"
        self.info(msg)
        self.info(f"  → Started at: {started_at}")
        self.info("-" * 80)

    def log_timing(self, label: str, seconds: float):
        """Log a timing measurement"""
        self.debug(f"  [timing] {label}: {seconds:.2f}s")

    def log_store_finished(self, store_name: str, started_at: datetime, seconds: float):
        """Log store-level elapsed time"""
        finished_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        self.info(f"  → Finished at: {finished_at}")
        self.info(f"  → Total duration: {seconds:.2f}s")

    def log_store_success(self, index: int, store_name: str, url: str,
                          review_count: int, has_popular_times: bool,
                          output_file: str, is_closed: Optional[bool] = None):
        """Log successful store crawl"""
        self.info(f"  ✓ Success: {store_name}")
        self.info(f"    - URL: {url}")
        self.info(f"    - Reviews: {review_count}")
        self.info(f"    - Popular times: {'Yes' if has_popular_times else 'No'}")
        if is_closed is not None:
            self.info(f"    - Closed: {'Yes' if is_closed else 'No'}")
        self.info(f"    - Saved to: {output_file}")

        # Add to JSON log
        self.json_log["stores"].append({
            "index": index,
            "store_name": store_name,
            "status": "success",
            "url": url,
            "review_count": review_count,
            "has_popular_times": has_popular_times,
            "is_closed": is_closed,
            "output_file": output_file,
            "error": None
        })
        self.json_log["summary"]["success"] += 1

    def log_store_failure(self, index: int, store_name: str,
                          error: str, url: Optional[str] = None):
        """Log failed store crawl"""
        self.warning(f"  ✗ Failed: {store_name}")
        self.warning(f"    - Error: {error}")
        if url:
            self.warning(f"    - URL: {url}")

        # Add to JSON log
        self.json_log["stores"].append({
            "index": index,
            "store_name": store_name,
            "status": "failed",
            "url": url,
            "review_count": 0,
            "has_popular_times": False,
            "output_file": None,
            "error": error
        })
        self.json_log["summary"]["failed"] += 1

    def log_store_not_found(self, index: int, store_name: str):
        """Log when store is not found on Google Maps"""
        self.log_store_failure(index, store_name, "Store not found on Google Maps")

    def log_search_url(self, query: str, search_url: str):
        """Log search URL"""
        self.info(f"  → Search URL: {search_url}")

    def log_place_url(self, place_url: str):
        """Log place URL found"""
        self.debug(f"  → Found place URL: {place_url}")

    def finalize(self):
        """Finalize logging and write JSON log"""
        self.json_log["end_time"] = datetime.now().isoformat()
        self.json_log["summary"]["total"] = len(self.json_log["stores"])

        # Write JSON log
        with open(self.json_log_file, "w", encoding="utf-8") as f:
            json.dump(self.json_log, f, ensure_ascii=False, indent=2)

        # Summary
        summary = self.json_log["summary"]
        self.info("")
        self.info("=" * 80)
        self.info("Crawling Summary")
        self.info("=" * 80)
        self.info(f"Total stores:    {summary['total']}")
        self.info(f"Success:         {summary['success']}")
        self.info(f"Failed:          {summary['failed']}")
        self.info(f"Success rate:    {summary['success']/summary['total']*100 if summary['total'] > 0 else 0:.1f}%")
        self.info("")
        self.info(f"Log file:        {self.log_file}")
        self.info(f"JSON log:        {self.json_log_file}")
        self.info("=" * 80)

    def log_exception(self, index: int, store_name: str, exception: Exception):
        """Log exception with full traceback"""
        import traceback
        error_msg = f"{type(exception).__name__}: {str(exception)}"
        self.error(f"  Exception in {store_name}: {error_msg}")
        self.debug(traceback.format_exc())
        self.log_store_failure(index, store_name, error_msg)
