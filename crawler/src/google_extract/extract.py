"""
Extract concise structured data from crawler/outputs/google_crawler DOM JSON files.
"""
import argparse
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional


def load_json(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def attrs(node: Dict[str, Any]) -> Dict[str, Any]:
    return node.get("attrs", {}) or {}


def classes(node: Dict[str, Any]) -> List[str]:
    value = attrs(node).get("class", [])
    if isinstance(value, list):
        return [str(item) for item in value]
    if isinstance(value, str):
        return value.split()
    return []


def children(node: Dict[str, Any]) -> List[Dict[str, Any]]:
    return [child for child in node.get("children", []) if isinstance(child, dict)]


def is_element(node: Dict[str, Any], tag: Optional[str] = None, class_name: Optional[str] = None) -> bool:
    if node.get("type") != "element":
        return False
    if tag and node.get("tag") != tag:
        return False
    if class_name and class_name not in classes(node):
        return False
    return True


def iter_nodes(node: Optional[Dict[str, Any]]) -> Iterable[Dict[str, Any]]:
    if not isinstance(node, dict):
        return
    yield node
    for child in children(node):
        yield from iter_nodes(child)


def first_node_by_class(node: Optional[Dict[str, Any]], class_name: str) -> Optional[Dict[str, Any]]:
    for candidate in iter_nodes(node):
        if class_name in classes(candidate):
            return candidate
    return None


def nodes_by_class(node: Optional[Dict[str, Any]], class_name: str) -> List[Dict[str, Any]]:
    return [candidate for candidate in iter_nodes(node) if class_name in classes(candidate)]


def text_content(node: Optional[Dict[str, Any]]) -> str:
    if not isinstance(node, dict):
        return ""

    if node.get("type") == "text":
        return str(node.get("text", "")).strip()

    parts: List[str] = []
    for child in node.get("children", []):
        if isinstance(child, dict):
            text = text_content(child)
            if text:
                parts.append(text)

    return " ".join(parts).strip()


def compact_text(value: str) -> str:
    return " ".join(value.split()).strip()


def load_google_config(project_root: Path) -> Dict[str, Any]:
    config_path = project_root / "crawler/src/google/config.json"
    if not config_path.exists():
        return {}
    try:
        return load_json(config_path)
    except Exception:
        return {}


def normalize_google_image_url(url: Optional[str]) -> Optional[str]:
    if not url or not isinstance(url, str):
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    return re.sub(r"=.+$", "", cleaned)


def build_sized_google_image_url(
    url: Optional[str],
    width: int,
    height: int,
) -> Optional[str]:
    normalized = normalize_google_image_url(url)
    if not normalized:
        return None
    return f"{normalized}=w{width}-h{height}-k-no"


def extract_image_urls(raw_urls: List[Any], image_config: Dict[str, Any]) -> List[str]:
    width = int(image_config.get("w_size", 1920) or 1920)
    height = int(image_config.get("h_size", 1080) or 1080)
    max_images = int(image_config.get("max_store_images", 0) or 0)

    items: List[str] = []
    seen = set()

    for raw_url in raw_urls or []:
        sized_url = build_sized_google_image_url(raw_url, width, height)
        if not sized_url or sized_url in seen:
            continue
        seen.add(sized_url)
        items.append(sized_url)
        if max_images > 0 and len(items) >= max_images:
            break

    return items


def parse_popular_time_label(label: Optional[str]) -> Optional[Dict[str, Any]]:
    if not label:
        return None

    normalized = compact_text(label)

    current_match = re.search(r"現在の混雑度は\s*(\d+)%、通常は\s*(\d+)%", normalized)
    if current_match:
        return {
            "kind": "current",
            "label": normalized,
            "current_percent": int(current_match.group(1)),
            "usual_percent": int(current_match.group(2)),
        }

    hour_match = re.search(r"(\d{1,2})時の混雑度は\s*(\d+)%", normalized)
    if hour_match:
        return {
            "kind": "hour",
            "label": normalized,
            "hour": int(hour_match.group(1)),
            "percent": int(hour_match.group(2)),
        }

    english_match = re.search(r"(\d{1,2})\s*(AM|PM).*?(\d+)%", normalized, re.IGNORECASE)
    if english_match:
        hour = int(english_match.group(1))
        period = english_match.group(2).upper()
        if period == "PM" and hour != 12:
            hour += 12
        if period == "AM" and hour == 12:
            hour = 0

        return {
            "kind": "hour",
            "label": normalized,
            "hour": hour,
            "percent": int(english_match.group(3)),
        }

    return {
        "kind": "raw",
        "label": normalized,
    }


def extract_popular_times(popular_dom: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not isinstance(popular_dom, dict):
        return None

    day_headers = nodes_by_class(popular_dom, "b9vadd")
    day_bodies = nodes_by_class(popular_dom, "g2BVhd")
    day_keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

    days = []
    for index, body in enumerate(day_bodies):
        day_key = day_keys[index] if index < len(day_keys) else f"day_{index}"
        label = compact_text(text_content(day_headers[index])) if index < len(day_headers) else None
        entries = []
        for bar in iter_nodes(body):
            if attrs(bar).get("role") != "img":
                continue

            parsed = parse_popular_time_label(attrs(bar).get("aria-label"))
            if parsed:
                parsed["day"] = day_key
                entries.append(parsed)

        if label or entries:
            days.append({
                "day": day_key,
                "label": label,
                "entries": entries,
            })

    return {
        "days": days,
    }


def extract_review(review_dom: Dict[str, Any]) -> Dict[str, Any]:
    author_name = compact_text(text_content(first_node_by_class(review_dom, "d4r55"))) or None
    author_meta = compact_text(text_content(first_node_by_class(review_dom, "RfnDt"))) or None
    rating_node = first_node_by_class(review_dom, "kvMYJc")
    review_date = compact_text(text_content(first_node_by_class(review_dom, "rsqaWe"))) or None

    body_node = first_node_by_class(review_dom, "MyEned") or first_node_by_class(review_dom, "wiI7pd")
    body_text = compact_text(text_content(body_node)) or None

    return {
        "author_name": author_name,
        "author_meta": author_meta,
        "rating_aria_label": attrs(rating_node).get("aria-label") if rating_node else None,
        "review_date": review_date,
        "review_text": body_text,
    }


def extract_reviews(review_doms: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [extract_review(review_dom) for review_dom in review_doms if isinstance(review_dom, dict)]


def extract_file(source_path: Path, image_config: Dict[str, Any]) -> Dict[str, Any]:
    data = load_json(source_path)
    return {
        "closure_notice": data.get("closure_notice"),
        "is_closed": bool(data.get("is_closed")),
        "query": data.get("query"),
        "store_ref": data.get("store_ref"),
        "tabelog_store_id": data.get("tabelog_store_id"),
        "url": data.get("url"),
        "place_rating": data.get("place_rating"),
        "place_review_total_count": data.get("place_review_total_count"),
        "image_panel_url": data.get("image_panel_url"),
        "image_urls": extract_image_urls(data.get("image_urls", []), image_config),
        "review_count": data.get("review_count", 0),
        "popular_times": extract_popular_times(data.get("popular_times")),
        "reviews": extract_reviews(data.get("reviews", [])),
    }


def process_all(
    input_dir: Path,
    output_dir: Path,
    image_config: Dict[str, Any],
    start: int = 0,
    end: Optional[int] = None,
) -> int:
    count = 0
    source_paths = sorted(input_dir.glob("*_*.json"))
    start_index = 0 if start <= 0 else start - 1
    selected_paths = source_paths[slice(start_index, end)]

    for source_path in selected_paths:
        extracted = extract_file(source_path, image_config)
        target_path = output_dir / source_path.name
        save_json(target_path, extracted)
        count += 1
    return count


def resolve_latest_google_crawler_dir(input_dir: Path) -> Path:
    candidates = [
        path
        for path in input_dir.iterdir()
        if path.is_dir() and re.fullmatch(r"\d{8}_\d{6}", path.name)
    ]

    if not candidates:
        return input_dir

    return sorted(candidates)[-1]


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract concise Google crawler data.")
    parser.add_argument(
        "--input-dir",
        default="crawler/outputs/google_crawler",
        help="Directory containing google_crawler JSON files.",
    )
    parser.add_argument(
        "--output-dir",
        default="crawler/outputs/google_extract",
        help="Directory to write extracted JSON files.",
    )
    parser.add_argument(
        "--start",
        type=int,
        default=1,
        help="One-based source file start index.",
    )
    parser.add_argument(
        "--end",
        type=int,
        default=None,
        help="Inclusive source file end index.",
    )
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parents[3]
    input_dir = project_root / args.input_dir
    output_root = project_root / args.output_dir
    google_config = load_google_config(project_root)
    image_config = google_config.get("image", {}) if isinstance(google_config.get("image", {}), dict) else {}

    if input_dir.name == "google_crawler":
        input_dir = resolve_latest_google_crawler_dir(input_dir)

    output_dir = output_root / datetime.now().strftime("%Y%m%d_%H%M%S")
    count = process_all(input_dir, output_dir, image_config, start=args.start, end=args.end)
    print(f"extracted {count} files from {input_dir} to {output_dir}")


if __name__ == "__main__":
    main()
