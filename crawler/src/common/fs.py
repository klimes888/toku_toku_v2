from __future__ import annotations

from datetime import datetime
import re
import unicodedata
from pathlib import Path
from typing import Optional


def ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def slugify(value: str, max_length: int = 120) -> str:
    normalized = unicodedata.normalize("NFKC", value or "")
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_text).strip("-").lower()
    if not slug:
        slug = "store"
    if len(slug) > max_length:
        slug = slug[:max_length].rstrip("-") or "store"
    return slug


def timestamp_dir_name() -> str:
    return datetime.now().strftime("%Y%m%d_%H%M%S")


def resolve_latest_dated_dir(root: Path) -> Optional[Path]:
    if not root.exists():
        return None

    dated_dirs = sorted(
        path
        for path in root.iterdir()
        if path.is_dir() and re.fullmatch(r"\d{8}_\d{6}", path.name)
    )
    return dated_dirs[-1] if dated_dirs else None


def ensure_timestamped_run_dir(root: Path) -> Path:
    return ensure_dir(root / timestamp_dir_name())
