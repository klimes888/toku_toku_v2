"""
Download Google image URLs from google_extract outputs without additional crawling.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime
from hashlib import sha256
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None


def load_json(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def resolve_latest_dated_dir(root: Path) -> Optional[Path]:
    if not root.exists():
        return None

    candidates = sorted(
        path
        for path in root.iterdir()
        if path.is_dir() and re.fullmatch(r"\d{8}_\d{6}", path.name)
    )
    return candidates[-1] if candidates else None


def timestamp_dir_name() -> str:
    return datetime.now().strftime("%Y%m%d_%H%M%S")


def guess_extension(url: str) -> str:
    path = urlparse(url).path
    ext = Path(path).suffix.lower()
    return ext if ext else ".jpg"


def build_filename(url: str, index: int) -> str:
    hash_value = sha256(url.encode("utf-8", errors="ignore")).hexdigest()[:16]
    return f"{index:04d}_{hash_value}{guess_extension(url)}"


def sanitize_store_dir_name(data: Dict[str, Any], source_path: Path) -> str:
    store_ref = data.get("store_ref") if isinstance(data.get("store_ref"), dict) else {}
    list_area_code = store_ref.get("list_area_code")
    tabelog_store_id = data.get("tabelog_store_id") or store_ref.get("tabelog_store_id")

    if list_area_code and tabelog_store_id:
        return f"{list_area_code}_store_{tabelog_store_id}"
    if tabelog_store_id:
        return f"store_{tabelog_store_id}"
    return source_path.stem


def download_image(session: Any, url: str, dest: Path, timeout_sec: int = 30) -> tuple[bool, int]:
    if dest.exists():
        try:
            return True, dest.stat().st_size
        except OSError:
            return True, 0

    if requests is None:
        return False, 0

    try:
        response = session.get(
            url,
            timeout=timeout_sec,
            headers={"Referer": "https://www.google.com/"},
        )
        response.raise_for_status()
        content = response.content
        if not content:
            return False, 0
        dest.write_bytes(content)
        return True, len(content)
    except Exception:
        return False, 0


def process_file(source_path: Path, output_root: Path, session: Any) -> Dict[str, Any]:
    data = load_json(source_path)
    store_dir = output_root / sanitize_store_dir_name(data, source_path)
    store_dir.mkdir(parents=True, exist_ok=True)

    image_urls = [url for url in data.get("image_urls", []) if isinstance(url, str) and url.strip()]
    downloaded_images: List[Dict[str, Any]] = []

    for index, url in enumerate(image_urls, start=1):
        filename = build_filename(url, index)
        dest = store_dir / filename
        ok, size = download_image(session, url, dest)
        downloaded_images.append(
            {
                "index": index,
                "source_url": url,
                "file_name": filename,
                "relative_path": str(dest.relative_to(output_root)),
                "downloaded": ok,
                "size_bytes": size,
            }
        )

    meta = {
        "query": data.get("query"),
        "store_ref": data.get("store_ref"),
        "tabelog_store_id": data.get("tabelog_store_id"),
        "url": data.get("url"),
        "image_panel_url": data.get("image_panel_url"),
        "image_count": len(downloaded_images),
        "images": downloaded_images,
    }
    save_json(store_dir / "meta.json", meta)
    return meta


def process_all(input_dir: Path, output_root: Path) -> Dict[str, Any]:
    session = requests.Session() if requests is not None else None
    metas: List[Dict[str, Any]] = []

    for source_path in sorted(input_dir.glob("*.json")):
        metas.append(process_file(source_path, output_root, session))

    manifest = {
        "generated_at": datetime.now().isoformat(),
        "input_dir": str(input_dir),
        "output_dir": str(output_root),
        "stores": [
            {
                "tabelog_store_id": meta.get("tabelog_store_id"),
                "query": meta.get("query"),
                "image_count": meta.get("image_count", 0),
                "image_panel_url": meta.get("image_panel_url"),
            }
            for meta in metas
        ],
        "store_count": len(metas),
    }
    save_json(output_root / "manifest.json", manifest)
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description="Download Google images from google_extract outputs.")
    parser.add_argument(
        "--input-dir",
        default="crawler/outputs/google_extract",
        help="Directory containing google_extract JSON files or its dated root.",
    )
    parser.add_argument(
        "--output-dir",
        default="crawler/outputs/google_images",
        help="Directory to write downloaded Google images.",
    )
    parser.add_argument(
        "--start",
        type=int,
        default=1,
        help="1-based inclusive start index for source JSON files.",
    )
    parser.add_argument(
        "--end",
        type=int,
        default=None,
        help="1-based inclusive end index for source JSON files.",
    )
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parents[3]
    input_root = project_root / args.input_dir
    output_root = project_root / args.output_dir

    input_dir = input_root
    if input_root.name == "google_extract":
        latest_dir = resolve_latest_dated_dir(input_root)
        if latest_dir is not None:
            input_dir = latest_dir

    run_output_dir = output_root / timestamp_dir_name()
    run_output_dir.mkdir(parents=True, exist_ok=True)
    source_files = sorted(input_dir.glob("*.json"))
    start_ordinal = max(args.start, 1)
    end_ordinal = len(source_files) if args.end is None else min(max(args.end, 1), len(source_files))
    selected_files = source_files[start_ordinal - 1 : end_ordinal]

    manifest = process_all_with_files(input_dir, run_output_dir, selected_files, start_ordinal, end_ordinal)
    print(
        f"downloaded google images for {manifest['store_count']} stores "
        f"from {input_dir} to {run_output_dir}"
    )


def process_all_with_files(
    input_dir: Path,
    output_root: Path,
    source_files: List[Path],
    start_ordinal: int,
    end_ordinal: int,
) -> Dict[str, Any]:
    session = requests.Session() if requests is not None else None
    metas: List[Dict[str, Any]] = []

    for source_path in source_files:
        metas.append(process_file(source_path, output_root, session))

    manifest = {
        "generated_at": datetime.now().isoformat(),
        "input_dir": str(input_dir),
        "output_dir": str(output_root),
        "range": {
            "start": start_ordinal,
            "end": end_ordinal,
            "selected_count": len(source_files),
        },
        "stores": [
            {
                "tabelog_store_id": meta.get("tabelog_store_id"),
                "query": meta.get("query"),
                "image_count": meta.get("image_count", 0),
                "image_panel_url": meta.get("image_panel_url"),
            }
            for meta in metas
        ],
        "store_count": len(metas),
    }
    save_json(output_root / "manifest.json", manifest)
    return manifest


if __name__ == "__main__":
    main()
