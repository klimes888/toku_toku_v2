from __future__ import annotations

import logging
import json
import os
import re
from hashlib import sha256
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional
from urllib.parse import urlparse

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None

from common.fs import ensure_dir, slugify
from common.http import build_session
from crawler.image_crawler import (
    extract_store_main_photo_urls,
    extract_official_photo_urls,
)
from crawler.menu_extractor import extract_menu_image_items

RE_WHITESPACE = re.compile(r"\s+")


def build_image_logger(log_dir: Optional[Path] = None) -> logging.Logger:
    logger = logging.getLogger("tabelog-image-cleanup")
    if logger.handlers:
        return logger
    log_root = log_dir or _resolve_images_root() / "logs"
    ensure_dir(log_root)
    logger.setLevel(logging.INFO)
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    logger.addHandler(stream_handler)

    file_handler = logging.FileHandler(log_root / "cleanup_image.log", encoding="utf-8")
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    return logger


def download_tabelog_images(
    files: List[Path],
    store_name: str,
    logger: Optional[logging.Logger] = None,
) -> Dict[str, Any]:
    image_logger = logger or build_image_logger()
    config = _load_detail_image_options()
    include_all_images = bool(config.get("is_include_images", True))
    if not include_all_images:
        return {
            "store": _build_disabled_download_result("store"),
            "menu": _build_disabled_download_result("menu"),
            "seat": _build_disabled_download_result("seat"),
        }

    session = build_session()
    include_store_images = bool(config.get("include_store_images", True))
    include_menu_images = bool(config.get("include_menu_images", True))
    include_seat_images = bool(config.get("include_seat_images", True))
    max_store_images = int(config.get("max_store_images", 0) or 0)
    max_menu_images = int(config.get("max_menu_images", 0) or 0)
    menu_per_images = int(config.get("menu_per_images", 0) or 0)
    max_seat_images = int(config.get("max_seat_images", 0) or 0)
    seat_per_images = int(config.get("seat_per_images", 0) or 0)

    store_html = _read_first_html(files, "store.html")
    store_photo_html = _read_first_html(files, "photos.html")
    store_urls: List[str] = []
    if include_store_images and max_store_images > 0:
        store_urls = extract_store_main_photo_urls(store_html) if store_html else []
        if not store_urls and store_photo_html:
            store_urls = extract_official_photo_urls(store_photo_html)
        store_urls = store_urls[:max_store_images]
    store_output_dir = _resolve_store_image_dir(store_name, "main")
    store_download = _download_images(
        session=session,
        image_urls=store_urls,
        output_dir=store_output_dir,
        logger=image_logger,
        label="store",
        filename_builder=_build_hashed_filename_from_url,
    )
    store_download_items = _build_store_download_items(
        image_urls=store_urls,
        output_dir=store_output_dir,
        saved_files=store_download.get("files", []),
    )
    store_download = {
        **store_download,
        "root": _format_download_path(store_output_dir),
        "items": store_download_items,
        "files": [
            _format_download_path(Path(path)) for path in store_download.get("files", [])
        ],
    }

    menu_items: List[Dict[str, Any]] = []
    party_detail_items: List[Dict[str, Any]] = []
    fallback_items: List[Dict[str, Any]] = []

    for file_path in files:
        name = file_path.name
        if name in {"menu.html", "menu_drink.html", "menu_party.html"} or name.startswith(
            "menu_party_detail_"
        ):
            html = _read_text(file_path)
            if not html:
                continue
            if name.startswith("menu_party_detail_"):
                party_detail_items += extract_menu_image_items(html, "party_detail")
            elif name == "menu_party.html":
                fallback_items += extract_menu_image_items(html, "party")
            elif name == "menu.html":
                fallback_items += extract_menu_image_items(html, "food")
            elif name == "menu_drink.html":
                fallback_items += extract_menu_image_items(html, "drink")

    menu_items = party_detail_items or fallback_items

    if include_menu_images and (menu_per_images > 0 or max_menu_images > 0):
        menu_items = _limit_items_per_key(menu_items, menu_per_images)
        menu_urls = [item.get("image_url") for item in menu_items if item.get("image_url")]
        menu_urls = _dedupe(menu_urls)
        # When per-menu limit is enabled, do not cap total images by max_menu_images.
        if menu_per_images <= 0 and max_menu_images > 0:
            menu_urls = menu_urls[:max_menu_images]
    else:
        menu_items = []
        menu_urls = []
    menu_output_dir = _resolve_store_image_dir(store_name, "menu")
    menu_download = _download_images(
        session=session,
        image_urls=menu_urls,
        output_dir=menu_output_dir,
        logger=image_logger,
        label="menu",
        filename_builder=_build_hashed_filename_from_url,
    )
    menu_download_items = _build_menu_download_items(
        menu_items=menu_items,
        selected_urls=menu_urls,
        output_dir=menu_output_dir,
        saved_files=menu_download.get("files", []),
    )
    menu_download = {
        **menu_download,
        "root": _format_download_path(menu_output_dir),
        "items": menu_download_items,
        "stats": {
            "menu_items": len(menu_items),
            "selected_urls": len(menu_urls),
            "mapped_items": len(menu_download_items),
            "downloaded_files": menu_download.get("count", 0),
        },
        "files": [
            _format_download_path(Path(path)) for path in menu_download.get("files", [])
        ],
    }

    seat_items: List[Dict[str, Any]] = []
    for file_path in files:
        if file_path.name == "table.html":
            html = _read_text(file_path)
            if html:
                seat_items += _extract_seat_image_items(html)

    if include_seat_images and (seat_per_images > 0 or max_seat_images > 0):
        seat_items = _limit_items_per_key(seat_items, seat_per_images)
        seat_urls = [item.get("image_url") for item in seat_items if item.get("image_url")]
        seat_urls = _dedupe(seat_urls)
        if seat_per_images <= 0 and max_seat_images > 0:
            seat_urls = seat_urls[:max_seat_images]
    else:
        seat_items = []
        seat_urls = []

    seat_output_dir = _resolve_store_image_dir(store_name, "seat")
    seat_download = _download_images(
        session=session,
        image_urls=seat_urls,
        output_dir=seat_output_dir,
        logger=image_logger,
        label="seat",
        filename_builder=_build_hashed_filename_from_url,
    )
    seat_download_items = _build_seat_download_items(
        seat_items=seat_items,
        selected_urls=seat_urls,
        output_dir=seat_output_dir,
        saved_files=seat_download.get("files", []),
    )
    seat_download = {
        **seat_download,
        "root": _format_download_path(seat_output_dir),
        "items": seat_download_items,
        "stats": {
            "seat_items": len(seat_items),
            "selected_urls": len(seat_urls),
            "mapped_items": len(seat_download_items),
            "downloaded_files": seat_download.get("count", 0),
        },
        "files": [
            _format_download_path(Path(path)) for path in seat_download.get("files", [])
        ],
    }

    return {
        "store": store_download,
        "menu": menu_download,
        "seat": seat_download,
    }


def _build_disabled_download_result(label: str) -> Dict[str, Any]:
    return {
        "root": None,
        "items": [],
        "files": [],
        "count": 0,
        "status": "disabled",
        "reason": "is_include_images=false",
        "label": label,
    }


def _build_menu_download_items(
    menu_items: List[Dict[str, Any]],
    selected_urls: List[str],
    output_dir: Path,
    saved_files: List[str],
) -> List[Dict[str, Any]]:
    selected_set = set(selected_urls or [])
    saved_set = {Path(path) for path in (saved_files or [])}
    items: List[Dict[str, Any]] = []
    if not selected_set:
        return items
    for item in menu_items:
        image_url = item.get("image_url")
        if not image_url:
            continue
        if image_url not in selected_set:
            continue
        filename = _build_hashed_filename_from_url(image_url)
        dest = output_dir / filename
        downloaded = dest in saved_set
        items.append(
            {
                "menu_name": item.get("menu_name"),
                "page_type": item.get("page_type"),
                "image_url": image_url,
                "downloaded": downloaded,
                "filename": filename,
                "downloaded_file": _format_download_path(dest) if downloaded else None,
            }
        )
    return items


def _build_store_download_items(
    image_urls: List[str],
    output_dir: Path,
    saved_files: List[str],
) -> List[Dict[str, Any]]:
    saved_set = {Path(path) for path in (saved_files or [])}
    items: List[Dict[str, Any]] = []
    for url in image_urls or []:
        if not url:
            continue
        title = _build_hash_from_url(url)
        filename = _build_hashed_filename_from_url(url)
        dest = output_dir / filename
        downloaded = dest in saved_set
        items.append(
            {
                "title": title,
                "url": url,
                "downloaded": downloaded,
                "filename": filename,
                "downloaded_file": _format_download_path(dest) if downloaded else None,
            }
        )
    return items


def _build_seat_download_items(
    seat_items: List[Dict[str, Any]],
    selected_urls: List[str],
    output_dir: Path,
    saved_files: List[str],
) -> List[Dict[str, Any]]:
    selected_set = set(selected_urls or [])
    saved_set = {Path(path) for path in (saved_files or [])}
    items: List[Dict[str, Any]] = []
    if not selected_set:
        return items
    for item in seat_items:
        image_url = item.get("image_url")
        if not image_url or image_url not in selected_set:
            continue
        hash_value = _build_hash_from_url(image_url)
        filename = _build_hashed_filename_from_url(image_url)
        dest = output_dir / filename
        downloaded = dest in saved_set
        items.append(
            {
                "type": item.get("seat_type"),
                "url": hash_value,
                "image_url": image_url,
                "downloaded": downloaded,
                "filename": filename,
                "downloaded_file": _format_download_path(dest) if downloaded else None,
            }
        )
    return items


def _resolve_images_root() -> Path:
    crawler_root = Path(__file__).resolve().parents[2]
    configured_root = os.environ.get("CRAWLER_CLEANUP_IMAGES_ROOT")
    if configured_root:
        return ensure_dir(Path(configured_root))
    return ensure_dir(crawler_root / "outputs" / "cleanup-images")


def _resolve_project_root() -> Path:
    images_root = _resolve_images_root()
    try:
        return images_root.parents[1]
    except IndexError:
        return images_root.parent


def _format_download_path(path: Path) -> str:
    project_root = _resolve_project_root()
    try:
        return str(path.relative_to(project_root))
    except ValueError:
        return str(path)


def _resolve_store_image_dir(store_name: str, category: str) -> Path:
    raw_name = (store_name or "store").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]+", raw_name):
        store_dir_name = raw_name
    else:
        store_dir_name = slugify(raw_name, max_length=120)
    output_dir = _resolve_images_root() / store_dir_name / category
    return ensure_dir(output_dir)


def _load_detail_image_options() -> Dict[str, Any]:
    config_path = Path(__file__).resolve().parents[1] / "crawler" / "config.json"
    if not config_path.exists():
        return {}
    try:
        payload = json.loads(config_path.read_text(encoding="utf-8"))
    except Exception:
        return {}
    image_options = payload.get("image_options")
    return image_options if isinstance(image_options, dict) else {}


def _read_first_html(files: List[Path], filename: str) -> Optional[str]:
    for file_path in files:
        if file_path.name == filename:
            return _read_text(file_path)
    return None


def _read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except Exception:  # pylint: disable=broad-except
        return ""


def _normalize_text(text: Optional[str]) -> Optional[str]:
    if text is None:
        return None
    cleaned = RE_WHITESPACE.sub(" ", text).strip()
    return cleaned or None


def _dedupe(urls: List[str]) -> List[str]:
    seen = set()
    unique: List[str] = []
    for url in urls:
        if not url or url in seen:
            continue
        seen.add(url)
        unique.append(url)
    return unique


def _limit_items_per_key(
    items: List[Dict[str, Any]],
    per_item_limit: int,
) -> List[Dict[str, Any]]:
    if per_item_limit <= 0:
        return list(items)
    counts: Dict[str, int] = {}
    filtered: List[Dict[str, Any]] = []
    for item in items:
        key = (
            item.get("menu_name")
            or item.get("seat_type")
            or item.get("image_url")
            or "unknown"
        )
        count = counts.get(key, 0)
        if count >= per_item_limit:
            continue
        counts[key] = count + 1
        filtered.append(item)
    return filtered


def _download_images(
    session: Any,
    image_urls: List[str],
    output_dir: Path,
    logger: logging.Logger,
    label: str,
    filename_builder: Optional[Callable[[str], str]] = None,
) -> Dict[str, Any]:
    filename_builder = filename_builder or _build_filename_from_url
    saved_files: List[str] = []
    for idx, url in enumerate(image_urls, start=1):
        filename = filename_builder(url)
        dest = output_dir / filename
        if dest.exists():
            saved_files.append(str(dest))
            logger.info("[%s] exists idx=%s url=%s dest=%s", label, idx, url, dest)
            continue
        logger.info("[%s] download start idx=%s url=%s dest=%s", label, idx, url, dest)
        ok, size = _download_image(session, url, dest)
        if ok:
            saved_files.append(str(dest))
            logger.info(
                "[%s] download ok idx=%s bytes=%s dest=%s", label, idx, size, dest
            )
        else:
            logger.info("[%s] download failed idx=%s url=%s", label, idx, url)
    return {
        "count": len(saved_files),
        "files": saved_files,
    }


def _download_image(session: Any, url: str, dest: Path, timeout_sec: int = 25) -> tuple[bool, int]:
    if dest.exists():
        try:
            return True, dest.stat().st_size
        except OSError:
            return True, 0
    if requests is not None:
        try:
            resp = session.get(
                url,
                timeout=timeout_sec,
                headers={"Referer": "https://tabelog.com/"},
            )
            if hasattr(resp, "raise_for_status"):
                resp.raise_for_status()
            data = getattr(resp, "content", None)
            if not data:
                return False, 0
            dest.write_bytes(data)
            return True, len(data)
        except Exception:
            return False, 0

    return False, 0


def _build_filename_from_url(url: str, max_length: int = 240) -> str:
    ext = _guess_extension(url)
    max_base = max(1, max_length - len(ext))
    base = slugify(url, max_length=max_length)
    if len(base) > max_base:
        base = base[:max_base]
    if not base:
        base = "image"
    return f"{base}{ext}"


def _build_hash_from_url(url: str, length: int = 16) -> str:
    return sha256(url.encode("utf-8", errors="ignore")).hexdigest()[:length]


def _build_hashed_filename_from_url(url: str) -> str:
    ext = _guess_extension(url)
    return f"{_build_hash_from_url(url)}{ext}"


def _guess_extension(url: str) -> str:
    path = urlparse(url).path
    ext = Path(path).suffix
    if ext:
        return ext
    return ".jpg"


def _extract_seat_image_items(html: str) -> List[Dict[str, Any]]:
    if not html or BeautifulSoup is None:
        return []
    soup = BeautifulSoup(html, "html.parser")
    items: List[Dict[str, Any]] = []
    for section in soup.select("#rstdtl-table .rstdtl-table-lst__contents"):
        title_node = section.select_one(".c-heading3__title")
        seat_type = _normalize_text(title_node.get_text(" ", strip=True)) if title_node else None
        for link in section.select(".rstdtl-table-lst__img a[href]"):
            image_url = link.get("href")
            if not image_url:
                continue
            items.append(
                {
                    "seat_type": seat_type,
                    "image_url": image_url,
                }
            )
    return items
