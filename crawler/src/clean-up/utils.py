from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List


@dataclass(frozen=True)
class CleanupPaths:
    crawler_output_root: Path
    cleanup_output_root: Path
    logs_dir: Path
    google_input_dir: Path
    tabelog_input_dir: Path
    google_output_dir: Path
    tabelog_output_dir: Path


def resolve_cleanup_paths(
    crawler_output_root: str,
    cleanup_output_root: str,
    logs_dir: str,
) -> CleanupPaths:
    crawler_root = Path(crawler_output_root).resolve()
    cleanup_root = Path(cleanup_output_root).resolve()
    logs_path = Path(logs_dir).resolve()

    google_input_dir = crawler_root / "google"
    tabelog_input_dir = crawler_root / "tabelog"
    google_output_dir = cleanup_root / "google"
    tabelog_output_dir = cleanup_root / "tabelog"

    google_output_dir.mkdir(parents=True, exist_ok=True)
    tabelog_output_dir.mkdir(parents=True, exist_ok=True)
    logs_path.mkdir(parents=True, exist_ok=True)

    return CleanupPaths(
        crawler_output_root=crawler_root,
        cleanup_output_root=cleanup_root,
        logs_dir=logs_path,
        google_input_dir=google_input_dir,
        tabelog_input_dir=tabelog_input_dir,
        google_output_dir=google_output_dir,
        tabelog_output_dir=tabelog_output_dir,
    )


def build_cleanup_logger(logs_dir: Path, level: str = "INFO") -> logging.Logger:
    logger = logging.getLogger("cleanup")
    if logger.handlers:
        return logger

    logs_dir.mkdir(parents=True, exist_ok=True)
    logger.setLevel(level.upper())
    logger.propagate = False

    formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")

    file_handler = logging.FileHandler(logs_dir / "cleanup.log", encoding="utf-8")
    file_handler.setFormatter(formatter)

    stream_handler = logging.StreamHandler()
    stream_handler.setFormatter(formatter)

    logger.addHandler(file_handler)
    logger.addHandler(stream_handler)
    return logger


def discover_google_store_files(root_dir: Path) -> Dict[str, List[Path]]:
    if not root_dir.exists():
        return {}
    grouped: Dict[str, List[Path]] = {}
    store_dirs = [path for path in root_dir.iterdir() if path.is_dir()]
    if store_dirs:
        for store_dir in sorted(store_dirs):
            files = sorted(store_dir.glob("*.html"))
            if files:
                grouped[store_dir.name] = files
        return grouped

    for file_path in sorted(path for path in root_dir.iterdir() if path.is_file()):
        name = file_path.name
        if name.startswith("search_page_") or name == "Untitled":
            continue
        if ".google." not in name:
            continue
        store_key = name.split(".google.", 1)[0]
        grouped.setdefault(store_key, []).append(file_path)
    return grouped


def discover_tabelog_store_files(root_dir: Path) -> Dict[str, List[Path]]:
    if not root_dir.exists():
        return {}
    grouped: Dict[str, List[Path]] = {}
    for store_dir in sorted(path for path in root_dir.iterdir() if path.is_dir()):
        files = sorted(store_dir.glob("*.html"))
        if files:
            grouped[store_dir.name] = files
    return grouped


def slug_to_display_name(slug: str) -> str:
    return slug.replace("_", " ").strip()


def write_json(path: Path, payload: Dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
