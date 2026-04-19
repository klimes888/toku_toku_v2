from __future__ import annotations

import json
import logging
import re
import urllib.request
from hashlib import sha256
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None

try:
    from playwright.sync_api import sync_playwright
except ImportError:  # pragma: no cover
    sync_playwright = None

from common.fs import ensure_dir, slugify
from crawler.parser import normalize_tabelog_url


def resolve_images_root() -> Path:
    crawler_root = Path(__file__).resolve().parents[2]
    return ensure_dir(crawler_root / "outputs" / "images")


def resolve_store_image_dir(store_name: str, category: str) -> Path:
    store_dir_name = slugify(store_name or "store", max_length=120)
    output_dir = resolve_images_root() / store_dir_name / category
    return ensure_dir(output_dir)


def load_image_config(config_path: Optional[Path] = None) -> Dict[str, Any]:
    if config_path is None:
        config_path = resolve_images_root() / "config.json"
    if not config_path.exists():
        return {}
    return json.loads(config_path.read_text(encoding="utf-8"))


def build_image_logger(log_dir: Optional[Path] = None) -> logging.Logger:
    logger = logging.getLogger("tabelog-image-crawler")
    if logger.handlers:
        return logger
    log_root = log_dir or resolve_images_root() / "logs"
    ensure_dir(log_root)
    logger.setLevel(logging.INFO)
    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)
    logger.addHandler(stream_handler)

    file_handler = logging.FileHandler(log_root / "image_crawler.log", encoding="utf-8")
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    return logger


def build_store_photo_list_url(store_url: str) -> Optional[str]:
    if not store_url:
        return None
    return f"{normalize_tabelog_url(store_url)}/dtlphotolst/smp2"


def extract_store_main_photo_urls(html: str) -> List[str]:
    if not html:
        return []

    if BeautifulSoup is None:
        return _extract_store_main_photo_urls_regex(html)

    soup = BeautifulSoup(html, "html.parser")
    urls: List[str] = []
    seen = set()

    def _add_url(value: Optional[str]) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned or cleaned in seen:
            return
        seen.add(cleaned)
        urls.append(cleaned)

    selectors = (
        ".rstdtl-top-postphoto__item a.js-imagebox-trigger[href]",
        ".rstdtl-top-postphoto a.js-imagebox-trigger[href]",
        ".rstdtl-top-postphoto__item a[href]",
    )
    for selector in selectors:
        for node in soup.select(selector):
            _add_url(node.get("href"))
        if urls:
            return urls

    return _extract_store_main_photo_urls_regex(html)


def _extract_store_main_photo_urls_regex(html: str) -> List[str]:
    urls: List[str] = []
    seen = set()

    def _add_url(value: Optional[str]) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned or cleaned in seen:
            return
        seen.add(cleaned)
        urls.append(cleaned)

    patterns = (
        r'(?is)<div[^>]+class=["\'][^"\']*rstdtl-top-postphoto[^"\']*["\'][^>]*>.*?</div>',
        r'(?is)<ul[^>]+class=["\'][^"\']*rstdtl-top-postphoto__list[^"\']*["\'][^>]*>.*?</ul>',
    )

    for pattern in patterns:
        for block in re.findall(pattern, html):
            for href in re.findall(
                r'(?is)<a[^>]+class=["\'][^"\']*js-imagebox-trigger[^"\']*["\'][^>]+href=["\']([^"\']+)["\']',
                block,
            ):
                _add_url(href)
            if urls:
                return urls

    return urls


def extract_official_photo_urls(html: str) -> List[str]:
    if not html:
        return []

    if BeautifulSoup is None:
        return _extract_official_photo_urls_regex(html)

    soup = BeautifulSoup(html, "html.parser")
    urls: List[str] = []
    seen = set()

    def _add_url(value: Optional[str]) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned or cleaned in seen:
            return
        seen.add(cleaned)
        urls.append(cleaned)

    headers = soup.find_all("h3")
    for header in headers:
        text = header.get_text(" ", strip=True)
        if not text or "公式写真" not in text:
            continue

        # Prefer thumbnail links under official photo section
        for node in header.next_elements:
            if node is header:
                continue
            if getattr(node, "name", None) == "h3":
                break
            if getattr(node, "name", None) == "a":
                classes = " ".join(node.get("class") or [])
                parent_classes = " ".join(node.parent.get("class") or []) if node.parent else ""
                if "rstdtl-thumb-list__target" in classes or "rstdtl-thumb-list__frame" in parent_classes:
                    _add_url(node.get("href"))
            if getattr(node, "name", None) != "img":
                continue
            classes = " ".join(node.get("class") or [])
            if "js-imagebox-photo" not in classes and "p-modal-image__image-photo" not in classes:
                continue
            _add_url(node.get("src") or node.get("data-src") or node.get("data-original"))

    if not urls:
        return _extract_official_photo_urls_regex(html)

    return urls


def _extract_official_photo_urls_regex(html: str) -> List[str]:
    urls: List[str] = []
    seen = set()

    h3_matches = list(re.finditer(r"(?is)<h3[^>]*>(.*?)</h3>", html))
    if not h3_matches:
        return []

    def _add_url(value: Optional[str]) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned or cleaned in seen:
            return
        seen.add(cleaned)
        urls.append(cleaned)

    for idx, match in enumerate(h3_matches):
        header_text = re.sub(r"<[^>]+>", " ", match.group(1))
        if "公式写真" not in header_text:
            continue
        start = match.end()
        end = h3_matches[idx + 1].start() if idx + 1 < len(h3_matches) else len(html)
        chunk = html[start:end]

        for link_match in re.finditer(r"(?is)<a[^>]+class=[\"']([^\"']+)[\"'][^>]+href=[\"']([^\"']+)[\"']", chunk):
            classes = link_match.group(1)
            if "rstdtl-thumb-list__target" in classes:
                _add_url(link_match.group(2))

        for img_match in re.finditer(r"(?is)<img[^>]+>", chunk):
            tag = img_match.group(0)
            if "js-imagebox-photo" not in tag and "p-modal-image__image-photo" not in tag:
                continue
            for attr in ("src", "data-src", "data-original"):
                attr_match = re.search(rf'{attr}\\s*=\\s*["\\\']([^"\\\']+)["\\\']', tag)
                if attr_match:
                    _add_url(attr_match.group(1))
                    break

    return urls


def crawl_store_images(
    session: Any,
    store_url: str,
    store_name: str,
    max_images: int,
    use_playwright: bool = True,
    playwright_timeout_ms: int = 20000,
    logger: Optional[logging.Logger] = None,
) -> Dict[str, Any]:
    image_logger = build_image_logger()

    page_url = build_store_photo_list_url(store_url)
    if not page_url:
        image_logger.info("[image] empty page_url store=%s", store_name)
        return {"page_url": None, "image_urls": [], "saved_files": [], "saved_count": 0}

    image_logger.info("[image] list url=%s store=%s", page_url, store_name)
    if logger:
        logger.info("[Tabelog] store image list url=%s", page_url)

    image_urls: List[str] = []

    if use_playwright and sync_playwright is not None:
        image_logger.info("[image] playwright start store=%s", store_name)
        image_urls = _extract_official_photo_urls_playwright(
            page_url=page_url,
            max_images=max_images,
            timeout_ms=playwright_timeout_ms,
            logger=image_logger,
        )

    if not image_urls:
        html = _fetch_html(session, page_url)
        image_logger.info(
            "[image] list fetched bytes=%s store=%s", len(html or ""), store_name
        )
        image_urls = extract_official_photo_urls(html)

    image_logger.info(
        "[image] extracted urls=%s store=%s",
        len(image_urls),
        store_name,
    )
    if max_images > 0:
        image_urls = image_urls[:max_images]

    saved_files: List[str] = []
    items: List[Dict[str, Any]] = []
    output_dir = resolve_store_image_dir(store_name, "main")

    for idx, url in enumerate(image_urls, start=1):
        filename = _build_filename_from_url(url)
        dest = output_dir / filename
        item = {
            "index": idx,
            "title": url,
            "url": url,
            "file": None,
            "downloaded": False,
        }
        if dest.exists():
            saved_files.append(str(dest))
            item["file"] = str(dest)
            item["downloaded"] = True
            items.append(item)
            continue
        image_logger.info("[image] download start idx=%s url=%s dest=%s", idx, url, dest)
        ok, size = _download_image(session, url, dest)
        if ok:
            saved_files.append(str(dest))
            image_logger.info(
                "[image] download ok idx=%s bytes=%s dest=%s", idx, size, dest
            )
            item["file"] = str(dest)
            item["downloaded"] = True
        else:
            image_logger.info(
                "[image] download failed idx=%s url=%s store=%s", idx, url, store_name
            )
        items.append(item)

    return {
        "page_url": page_url,
        "image_urls": image_urls,
        "items": items,
        "saved_files": saved_files,
        "saved_count": len(saved_files),
    }


def download_menu_images(
    session: Any,
    store_name: str,
    image_items: List[Dict[str, Any]],
    max_images: int,
    per_item_limit: int = 0,
    logger: Optional[logging.Logger] = None,
) -> Dict[str, Any]:
    image_logger = build_image_logger()
    if not image_items:
        return {"items": [], "saved_files": [], "saved_count": 0}

    filtered_items = _limit_items_per_key(image_items, per_item_limit)
    unique_urls: List[str] = []
    seen = set()
    for item in filtered_items:
        url = item.get("image_url")
        if not url or url in seen:
            continue
        seen.add(url)
        unique_urls.append(url)

    # When per-item limit is enabled, do not cap total images by max_images.
    if per_item_limit <= 0 and max_images > 0:
        unique_urls = unique_urls[:max_images]

    output_dir = resolve_store_image_dir(store_name, "menu")
    saved_files: List[str] = []
    url_to_file: Dict[str, str] = {}

    if logger:
        logger.info(
            "[Tabelog] menu image candidates=%s filtered_items=%s",
            len(unique_urls),
            len(filtered_items),
        )

    allowed_urls = set(unique_urls)
    for idx, url in enumerate(unique_urls, start=1):
        filename = _build_filename_from_url(url)
        dest = output_dir / filename
        image_logger.info("[menu-image] download start idx=%s url=%s dest=%s", idx, url, dest)
        if dest.exists():
            url_to_file[url] = str(dest)
            saved_files.append(str(dest))
            image_logger.info("[menu-image] download exists idx=%s dest=%s", idx, dest)
            continue
        ok, size = _download_image(session, url, dest)
        if ok:
            url_to_file[url] = str(dest)
            saved_files.append(str(dest))
            image_logger.info(
                "[menu-image] download ok idx=%s bytes=%s dest=%s", idx, size, dest
            )
        else:
            image_logger.info("[menu-image] download failed idx=%s url=%s", idx, url)

    updated_items: List[Dict[str, Any]] = []
    for item in filtered_items:
        url = item.get("image_url")
        if not url or url not in allowed_urls:
            continue
        entry = {
            "menu_name": item.get("menu_name"),
            "page_type": item.get("page_type"),
            "title": url,
            "url": url,
            "file": url_to_file.get(url),
            "downloaded": bool(url and url in url_to_file),
        }
        updated_items.append(entry)

    return {
        "items": updated_items,
        "saved_files": saved_files,
        "saved_count": len(saved_files),
    }


def _limit_items_per_key(
    items: List[Dict[str, Any]],
    per_item_limit: int,
) -> List[Dict[str, Any]]:
    if per_item_limit <= 0:
        return list(items)

    counts: Dict[str, int] = {}
    filtered: List[Dict[str, Any]] = []
    for item in items:
        key = item.get("menu_name") or item.get("image_url") or "unknown"
        count = counts.get(key, 0)
        if count >= per_item_limit:
            continue
        counts[key] = count + 1
        filtered.append(item)
    return filtered


def _fetch_html(session: Any, url: str, timeout_sec: int = 25) -> str:
    try:
        response = session.get(url, timeout=timeout_sec)
        if hasattr(response, "raise_for_status"):
            response.raise_for_status()
        return getattr(response, "text", "") or ""
    except Exception:
        return ""


def _guess_extension(url: str) -> str:
    path = urlparse(url).path
    ext = Path(path).suffix
    if ext:
        return ext
    return ".jpg"


def _build_filename_from_url(url: str, max_length: int = 120) -> str:
    ext = _guess_extension(url)
    max_base = max(1, max_length - len(ext))
    slug_full = slugify(url, max_length=200)
    if len(slug_full) > max_base:
        hash_suffix = sha256(url.encode("utf-8")).hexdigest()[:8]
        trim_len = max(1, max_base - 9)
        base = f"{slug_full[:trim_len]}_{hash_suffix}"
    else:
        base = slug_full or "image"
    return f"{base}{ext}"


def _download_image(
    session: Any, url: str, dest: Path, timeout_sec: int = 25
) -> tuple[bool, int]:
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

    headers = getattr(session, "headers", {}) if session else {}
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as response:
            data = response.read()
            if not data:
                return False, 0
            dest.write_bytes(data)
            return True, len(data)
    except Exception:
        return False, 0


def _extract_official_photo_urls_playwright(
    page_url: str,
    max_images: int,
    timeout_ms: int,
    logger: logging.Logger,
) -> List[str]:
    if sync_playwright is None:
        logger.info("[image] playwright not installed")
        return []

    urls: List[str] = []
    seen = set()

    def _add(value: Optional[str]) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned or cleaned in seen:
            return
        seen.add(cleaned)
        urls.append(cleaned)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            context = browser.new_context(locale="ja-JP")
            page = context.new_page()
            page.goto(page_url, wait_until="domcontentloaded", timeout=timeout_ms)
            page.wait_for_timeout(800)

            h3s = page.locator("h3")
            count = h3s.count()
            logger.info("[image] h3 count=%s", count)

            target_index: Optional[int] = None
            for i in range(count):
                text = h3s.nth(i).inner_text().strip()
                if "公式写真" in text:
                    target_index = i
                    break

            if target_index is None:
                logger.info("[image] official section not found")
                return urls

            start = h3s.nth(target_index)
            # Collect thumbnails until next h3
            thumbnails = start.locator(
                "xpath=following::*[not(self::h3)]//img"
            )
            thumb_count = thumbnails.count()
            logger.info("[image] thumbnail candidates=%s", thumb_count)

            for idx in range(thumb_count):
                if max_images > 0 and len(urls) >= max_images:
                    break
                thumb = thumbnails.nth(idx)
                try:
                    page.evaluate("(node) => node.scrollIntoView({block: 'center'})", thumb)
                except Exception:
                    pass
                clicked = False
                try:
                    thumb.click(timeout=timeout_ms)
                    clicked = True
                except Exception:
                    try:
                        handle = thumb.evaluate_handle(
                            "node => node.closest('a,button')"
                        )
                        if handle:
                            page.evaluate("(node) => node.click()", handle)
                            clicked = True
                    except Exception:
                        clicked = False
                if not clicked:
                    logger.info("[image] click failed idx=%s", idx + 1)
                    continue

                page.wait_for_timeout(500)
                modal_img = page.locator("img.js-imagebox-photo")
                if modal_img.count() == 0:
                    modal_img = page.locator("img.p-modal-image__image-photo")

                if modal_img.count() > 0:
                    src = modal_img.first.get_attribute("src")
                    _add(src)
                    logger.info("[image] modal src=%s", src)

                try:
                    page.keyboard.press("Escape")
                except Exception:
                    pass

            return urls
        finally:
            browser.close()
