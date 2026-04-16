from __future__ import annotations

import re
import unicodedata
from pathlib import Path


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
