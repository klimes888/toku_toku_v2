from __future__ import annotations

import argparse
import json
import logging
import re
import sys
import time
import requests
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urljoin, urlparse, urlunparse, urlencode

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[1]))

from common.fs import ensure_timestamped_run_dir
from common.http import build_session, utc_now_iso
from crawler.parser import extract_store_urls, normalize_tabelog_url

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_DIGITS = re.compile(r"\d+")


def _project_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _config_path() -> Path:
    return Path(__file__).resolve().parent / "config.json"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="List up Tabelog stores by list search")
    parser.add_argument("--config", default=str(_config_path()))
    parser.add_argument("--max-pages", type=int, default=None)
    return parser.parse_args()


def load_json(path: Path) -> Dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, payload: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def build_logger(log_dir: Path, level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger("list-up-store-tabelog")
    if logger.handlers:
        return logger
    log_dir.mkdir(parents=True, exist_ok=True)
    logger.setLevel(level.upper())
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")
    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    logger.addHandler(stream_handler)
    file_handler = logging.FileHandler(log_dir / "list_up_store_tabelog.log", encoding="utf-8")
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    return logger


def build_page_url(base_url: str, page_param: str, page: int) -> str:
    parsed = urlparse(base_url)
    query = parse_qs(parsed.query, keep_blank_values=True)
    query[page_param] = [str(page)]
    new_query = urlencode(query, doseq=True)
    return urlunparse(parsed._replace(query=new_query))


def fetch_html(session: Any, url: str, timeout_sec: int) -> str:
    response = session.get(url, timeout=timeout_sec)
    response.raise_for_status()
    return response.text


def fetch_response(session: Any, url: str, timeout_sec: int):
    response = session.get(url, timeout=timeout_sec)
    response.raise_for_status()
    return response


def _text_or_none(node) -> Optional[str]:
    if not node:
        return None
    text = re.sub(r"\s+", " ", node.get_text(" ", strip=True))
    return text or None


def _normalize_name(name: Optional[str]) -> Optional[str]:
    if not name:
        return None
    return re.sub(r"\s+", " ", name).strip().lower() or None


def _extract_store_id(url: str) -> Optional[str]:
    if not url:
        return None
    match = re.search(r"/(\d+)/?$", url)
    if match:
        return match.group(1)
    return None


def _split_area_genre(text: str) -> Tuple[Optional[str], List[str]]:
    if not text:
        return None, []
    parts = [part.strip() for part in re.split(r"[／/]", text) if part.strip()]
    if not parts:
        return None, []
    if len(parts) == 1:
        return parts[0], []
    return parts[0], parts[1:]


def extract_store_items(html: str) -> List[Dict[str, Any]]:
    if not html:
        return []

    items: List[Dict[str, Any]] = []

    if BeautifulSoup is None:
        for url in extract_store_urls(html):
            items.append(
                {
                    "store_url": url,
                    "store_id": _extract_store_id(url),
                    "name": None,
                }
            )
        return items

    soup = BeautifulSoup(html, "html.parser")
    containers = soup.select(
        "li.list-rst, div.list-rst, article.list-rst, li.list-rst__rst"
    )
    if not containers:
        containers = soup.select("[data-list-type='rst']") or []

    for container in containers:
        name_node = container.select_one(
            "a.list-rst__rst-name-target, a.rst__rst-name-target, a[href*='/A400']"
        )
        if not name_node:
            continue
        store_url = name_node.get("href")
        store_url = normalize_tabelog_url(store_url) if store_url else None
        name = _text_or_none(name_node)
        rating = _text_or_none(
            container.select_one("span.list-rst__rating-val, span.c-rating__val")
        )
        review_count_raw = _text_or_none(
            container.select_one("em.list-rst__rvw-count-num, em.c-rating__val")
        )
        review_count = None
        if review_count_raw:
            match = RE_DIGITS.search(review_count_raw.replace(",", ""))
            if match:
                review_count = int(match.group(0))
        area_genre_raw = _text_or_none(container.select_one("span.list-rst__area-genre"))
        area, genres = _split_area_genre(area_genre_raw or "")
        address = _text_or_none(container.select_one(".list-rst__rst-address, .rst__address"))

        items.append(
            {
                "store_url": store_url,
                "store_id": _extract_store_id(store_url or ""),
                "name": name,
                "rating": rating,
                "review_count": review_count,
                "area": area,
                "genres": genres,
                "address": address,
            }
        )

    if not items:
        for url in extract_store_urls(html):
            items.append(
                {
                    "store_url": url,
                    "store_id": _extract_store_id(url),
                    "name": None,
                }
            )

    return items


def is_empty_result_page(html: str) -> bool:
    if not html:
        return True
    if "ご指定の条件に該当するお店は見つかりませんでした。" in html:
        return True
    if "検索条件を変更して、再度検索してください。" in html:
        return True
    if BeautifulSoup is None:
        return False
    soup = BeautifulSoup(html, "html.parser")
    text = _text_or_none(soup)
    if not text:
        return True
    if "ご指定の条件に該当するお店は見つかりませんでした。" in text:
        return True
    if "検索条件を変更して、再度検索してください。" in text:
        return True
    return False


def _normalize_page_href(href: Optional[str], current_url: str) -> Optional[str]:
    if not href:
        return None
    href = href.strip()
    if not href or href.startswith("#") or href.lower().startswith("javascript:"):
        return None
    return urljoin(current_url, href)


def extract_next_page_url(html: str, current_url: str, page_param: str) -> Optional[str]:
    if not html:
        return None
    if BeautifulSoup is not None:
        soup = BeautifulSoup(html, "html.parser")

        link = soup.select_one("link[rel='next']")
        if link:
            next_url = _normalize_page_href(link.get("href"), current_url)
            if next_url:
                return next_url

        selectors = (
            "a[rel='next']",
            "li.c-pagination__arrow--next a",
            ".c-pagination a[aria-label*='次']",
            ".c-pagination a[title*='次']",
            ".c-pagination a[aria-label*='next']",
            ".c-pagination a[title*='next']",
            "a.c-pagination__arrow--next-target",
        )
        for selector in selectors:
            node = soup.select_one(selector)
            if not node:
                continue
            next_url = _normalize_page_href(node.get("href"), current_url)
            if next_url:
                return next_url

        for node in soup.select("a[href]"):
            text = _text_or_none(node) or ""
            href = node.get("href")
            next_url = _normalize_page_href(href, current_url)
            if not next_url:
                continue
            if any(token in text for token in ("次へ", "次の20件", "Next")):
                return next_url

    parsed = urlparse(current_url)
    query = parse_qs(parsed.query, keep_blank_values=True)
    page_values = query.get(page_param, [])
    if not page_values:
        return None
    try:
        next_page = int(page_values[0]) + 1
    except (TypeError, ValueError):
        return None
    query[page_param] = [str(next_page)]
    return urlunparse(parsed._replace(query=urlencode(query, doseq=True)))


def _store_keys(items: List[Dict[str, Any]]) -> Tuple[str, ...]:
    keys: List[str] = []
    for item in items:
        store_url = item.get("store_url")
        store_id = item.get("store_id")
        name = item.get("name")
        key = store_id or store_url or (name.strip().lower() if isinstance(name, str) else None)
        if key:
            keys.append(str(key))
    return tuple(keys)


def merge_store(
    stores: Dict[str, Dict[str, Any]],
    item: Dict[str, Any],
    source: Dict[str, Any],
) -> None:
    store_key = item.get("store_id") or item.get("store_url")
    if not store_key:
        return
    if store_key not in stores:
        stores[store_key] = {
            "store_id": item.get("store_id"),
            "store_url": item.get("store_url"),
            "list_area_code": source.get("base_key"),
            "name": item.get("name"),
            "rating": item.get("rating"),
            "review_count": item.get("review_count"),
            "area": item.get("area"),
            "genres": item.get("genres"),
            "address": item.get("address"),
            "sources": [source],
        }
        return
    existing = stores[store_key]
    existing["sources"].append(source)
    for key, value in item.items():
        if value is None or key in ("sources",):
            continue
        if not existing.get(key):
            existing[key] = value
    if not existing.get("list_area_code"):
        existing["list_area_code"] = source.get("base_key")


def run_list_up(
    config: Dict[str, Any],
    max_pages_override: Optional[int],
    logger,
    run_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    search_conf = config["search"]
    base_urls = _resolve_base_urls(search_conf)
    page_param = search_conf.get("page_param", "PG")
    start_page = int(search_conf.get("start_page", 1))
    raw_max_pages = search_conf.get("max_pages", 20)
    max_pages = _resolve_max_pages(raw_max_pages)
    if max_pages_override is not None:
        max_pages = max_pages_override

    request_conf = config.get("requests", {})
    timeout_sec = int(request_conf.get("timeout_sec", 30))
    delay_sec = float(request_conf.get("delay_sec", 1.0))
    stop_on_empty = int(request_conf.get("stop_on_empty_pages", 2))

    output_conf = config.get("output", {})
    base_dir = Path(output_conf.get("base_dir", "outputs/list-up-store/tabelog"))
    if not base_dir.is_absolute():
        base_dir = _project_root() / base_dir
    active_run_dir = run_dir or ensure_timestamped_run_dir(base_dir)
    raw_dir = active_run_dir / "raw"
    logs_dir = active_run_dir / "logs"
    raw_dir.mkdir(parents=True, exist_ok=True)
    logs_dir.mkdir(parents=True, exist_ok=True)

    session = build_session()

    stores: Dict[str, Dict[str, Any]] = {}
    pages_meta: List[Dict[str, Any]] = []
    stores_by_base: Dict[str, Dict[str, Dict[str, Any]]] = {}
    pages_by_base: Dict[str, List[Dict[str, Any]]] = {}

    page_limit = start_page + max_pages
    for base_index, base_url in enumerate(base_urls, start=1):
        if not base_url:
            continue
        base_key = _derive_base_key(base_url, base_index)
        empty_streak = 0
        previous_page_keys: Optional[Tuple[str, ...]] = None
        if base_key not in stores_by_base:
            stores_by_base[base_key] = {}
        if base_key not in pages_by_base:
            pages_by_base[base_key] = []
        next_page_url: Optional[str] = None
        for page_no in range(start_page, page_limit):
            page_url = next_page_url or build_page_url(base_url, page_param, page_no)
            logger.info("Fetch base=%s page=%s url=%s", base_key, page_no, page_url)

            try:
                response = fetch_response(session, page_url, timeout_sec)
            except requests.exceptions.HTTPError as exc:
                status_code = getattr(exc.response, "status_code", None)
                if status_code == 400:
                    logger.info(
                        "Stop: base=%s got 400 (treated as 404) url=%s",
                        base_key,
                        page_url,
                    )
                    break
                raise
            html = response.text
            if is_empty_result_page(html):
                logger.info("Stop: base=%s no results page detected", base_key)
                break
            page_filename = f"{base_key}_page_{page_no:03d}.html"
            write_text(raw_dir / page_filename, html)

            items = extract_store_items(html)
            current_page_keys = _store_keys(items)
            if previous_page_keys is not None and current_page_keys and current_page_keys == previous_page_keys:
                logger.info(
                    "Stop: base=%s page=%s repeated same store list as previous page",
                    base_key,
                    page_no,
                )
                break
            if not items:
                empty_streak += 1
            else:
                empty_streak = 0

            for rank, item in enumerate(items, start=1):
                merge_store(
                    stores_by_base[base_key],
                    item,
                    {"page": page_no, "rank": rank, "file": page_filename, "base_key": base_key},
                )
                merge_store(
                    stores,
                    item,
                    {"page": page_no, "rank": rank, "file": page_filename, "base_key": base_key},
                )

            page_entry = {
                "page": page_no,
                "url": page_url,
                "file": page_filename,
                "store_count": len(items),
                "base_key": base_key,
            }
            pages_meta.append(page_entry)
            pages_by_base[base_key].append(page_entry)
            previous_page_keys = current_page_keys

            if empty_streak >= stop_on_empty:
                logger.info("Stop: base=%s empty pages streak=%s", base_key, empty_streak)
                break

            next_page_url = extract_next_page_url(html, str(response.url), page_param)
            if not next_page_url:
                logger.info("Stop: base=%s next page link not found after page=%s", base_key, page_no)
                break

            if delay_sec > 0:
                time.sleep(delay_sec)

    output_payload = {
        "schema_version": "0.1",
        "generated_at": utc_now_iso(),
        "source": {
            "site": "tabelog",
            "base_urls": base_urls,
            "page_param": page_param,
        },
        "stats": {
            "pages_fetched": len(pages_meta),
            "unique_stores": len(stores),
        },
        "pages": pages_meta,
        "stores": list(stores.values()),
    }
    output_name = config.get("output", {}).get("output_file", "tabelog_fukuoka_izakaya.json")
    output_path = active_run_dir / output_name
    write_json(output_path, output_payload)

    if stores_by_base:
        stem = output_path.stem
        suffix = output_path.suffix or ".json"
        for base_key, base_stores in stores_by_base.items():
            base_pages = pages_by_base.get(base_key, [])
            base_payload = {
                "schema_version": output_payload["schema_version"],
                "generated_at": output_payload["generated_at"],
                "source": {
                    "site": "tabelog",
                    "base_url": _find_base_url(base_urls, base_key),
                    "base_key": base_key,
                    "page_param": page_param,
                },
                "stats": {
                    "pages_fetched": len(base_pages),
                    "unique_stores": len(base_stores),
                },
                "pages": base_pages,
                "stores": list(base_stores.values()),
            }
            base_output_name = f"{stem}_{base_key}{suffix}"
            write_json(base_dir / base_output_name, base_payload)
    return output_payload


def _resolve_max_pages(value: Any) -> int:
    if isinstance(value, str) and value.strip().lower() == "max":
        return 1000000
    try:
        return int(value)
    except (TypeError, ValueError):
        return 20


def _resolve_base_urls(search_conf: Dict[str, Any]) -> List[str]:
    base_urls = search_conf.get("base_urls")
    if isinstance(base_urls, list):
        return [str(url) for url in base_urls if url]
    base_url = search_conf.get("base_url")
    return [str(base_url)] if base_url else []


def _derive_base_key(base_url: str, index: int) -> str:
    try:
        parsed = urlparse(base_url)
        query = parse_qs(parsed.query, keep_blank_values=True)
        area = query.get("LstAre", [])
        if area:
            return str(area[0])
    except Exception:
        pass
    return f"base{index:02d}"


def _find_base_url(base_urls: List[str], base_key: str) -> Optional[str]:
    if not base_urls:
        return None
    for url in base_urls:
        try:
            parsed = urlparse(url)
            query = parse_qs(parsed.query, keep_blank_values=True)
            area = query.get("LstAre", [])
            if area and str(area[0]) == base_key:
                return url
        except Exception:
            continue
    return base_urls[0] if base_urls else None


def main() -> None:
    args = parse_args()
    config = load_json(Path(args.config))
    output_conf = config.get("output", {})
    base_dir = Path(output_conf.get("base_dir", "outputs/list-up-store/tabelog"))
    if not base_dir.is_absolute():
        base_dir = _project_root() / base_dir
    run_dir = ensure_timestamped_run_dir(base_dir)
    logger = build_logger(run_dir / "logs", level=config.get("logging", {}).get("level", "INFO"))

    run_list_up(config, args.max_pages, logger, run_dir)


if __name__ == "__main__":
    main()
