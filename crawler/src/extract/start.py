from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from copy import deepcopy
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

if __package__ is None or __package__ == "":
    sys.path.append(str(Path(__file__).resolve().parents[1]))

from common.fs import ensure_timestamped_run_dir, resolve_latest_dated_dir


RE_JSON_REF = re.compile(r"([\w\.-]+\.json)/([A-Za-z0-9_\.\[\]-]+)")
SEAT_KEYWORD_RULES: List[Tuple[str, Tuple[str, ...]]] = [
    ("カウンター", ("カウンター席", "カウンター", "counter")),
    ("テーブル席", ("テーブル席", "テーブル", "table")),
    ("完全個室", ("完全個室",)),
    ("半個室", ("半個室",)),
    ("座敷", ("座敷", "お座敷")),
    ("掘りごたつ", ("掘りごたつ", "掘り炬燵", "堀りごたつ", "堀り炬燵")),
    ("テラス", ("テラス", "テラス席")),
    ("立ち飲み席", ("立ち飲み",)),
    ("貸切", ("貸切",)),
    ("離れ", ("離れ",)),
]
SEAT_NEGATIVE_PATTERNS = {
    "完全個室": re.compile(r"(?:個室|完全個室)\s*[：: ]?\s*無"),
    "半個室": re.compile(r"半個室\s*[：: ]?\s*無"),
    "貸切": re.compile(r"貸切\s*[：: ]?\s*(?:不可|無)"),
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Extract merged store payloads.")
    parser.add_argument(
        "--cleanup-root",
        default=str(Path(__file__).resolve().parents[2] / "outputs" / "cleanup"),
        help="Cleanup output root (tabelog stores)",
    )
    parser.add_argument(
        "--output-root",
        default=str(Path(__file__).resolve().parents[2] / "outputs" / "extract"),
        help="Extraction output root",
    )
    parser.add_argument(
        "--template",
        default=str(Path(__file__).resolve().with_name("store_standard.ts")),
        help="Template file with path mappings",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    cleanup_root = resolve_cleanup_root(Path(args.cleanup_root).resolve())
    output_root = ensure_timestamped_run_dir(Path(args.output_root).resolve())
    template = _load_template(Path(args.template).resolve())

    if not cleanup_root.exists():
        return

    for store_dir in sorted(path for path in cleanup_root.iterdir() if path.is_dir()):
        data_by_file = _load_store_jsons(store_dir)
        if not data_by_file:
            continue

        payload = _resolve_template(template, data_by_file)
        _apply_seat_fallback(payload, data_by_file)
        crawled_at = _resolve_crawl_time(data_by_file)
        store_id = _resolve_store_id(payload, store_dir.name)
        if store_id:
            payload.setdefault("store", {})
            payload["store"]["store_id"] = store_id

        comments = payload.pop("comments", None)
        menu = payload.pop("menu", None)
        if crawled_at:
            payload["crawl"] = {"crawled_at": crawled_at}

        out_dir = output_root / store_dir.name
        out_dir.mkdir(parents=True, exist_ok=True)
        out_path = out_dir / "store.json"
        out_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        if comments is not None:
            reviews_payload = {
                "store_id": store_id or store_dir.name,
                "crawl": {"crawled_at": crawled_at} if crawled_at else None,
                "comments": comments,
            }
            if reviews_payload.get("crawl") is None:
                reviews_payload.pop("crawl", None)
            reviews_path = out_dir / "reviews.json"
            reviews_path.write_text(
                json.dumps(reviews_payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        if menu is not None:
            menu_payload = {
                "store_id": store_id or store_dir.name,
                "crawl": {"crawled_at": crawled_at} if crawled_at else None,
                "menu": menu,
            }
            if menu_payload.get("crawl") is None:
                menu_payload.pop("crawl", None)
            menu_path = out_dir / "menu.json"
            menu_path.write_text(
                json.dumps(menu_payload, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )


def resolve_cleanup_root(root: Path) -> Path:
    latest_run_dir = resolve_latest_dated_dir(root)
    if latest_run_dir is not None:
        return latest_run_dir

    legacy_tabelog_dir = root / "tabelog"
    if legacy_tabelog_dir.exists() and legacy_tabelog_dir.is_dir():
        return legacy_tabelog_dir

    if root.exists() and any(path.is_dir() for path in root.iterdir()):
        return root

    return root


def _resolve_store_id(payload: Dict[str, Any], fallback: str) -> str:
    store = payload.get("store") if isinstance(payload, dict) else None
    if isinstance(store, dict):
        store_id = store.get("store_id")
        if store_id:
            return str(store_id)
    return fallback


def _apply_seat_fallback(payload: Dict[str, Any], data_by_file: Dict[str, Any]) -> None:
    store = payload.get("store")
    if not isinstance(store, dict):
        return
    if isinstance(store.get("seats"), list) and store.get("seats"):
        return

    table_payload = data_by_file.get("tabelog.table.json")
    if not isinstance(table_payload, dict):
        return

    existing_seats = table_payload.get("seats")
    if isinstance(existing_seats, list) and existing_seats:
        store["seats"] = existing_seats
        return

    table_data = table_payload.get("table_page")
    inferred_seats = _infer_tabelog_seats(table_data)
    if inferred_seats:
        store["seats"] = inferred_seats


def _load_store_jsons(store_dir: Path) -> Dict[str, Any]:
    data: Dict[str, Any] = {}
    for path in store_dir.glob("*.json"):
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
            if path.name == "reviews.json" and isinstance(payload, dict):
                if "reviews" not in payload and "comments" in payload:
                    payload["reviews"] = payload["comments"]
            data[path.name] = payload
        except Exception:
            continue
    return data


def _resolve_crawl_time(data_by_file: Dict[str, Any]) -> Optional[str]:
    store_meta = data_by_file.get("store.json")
    candidates: List[str] = []
    if isinstance(store_meta, dict):
        crawl = store_meta.get("crawl")
        if isinstance(crawl, dict):
            crawled_at = crawl.get("crawled_at")
            if crawled_at:
                return str(crawled_at)
        inputs = store_meta.get("inputs", {})
        if isinstance(inputs, dict):
            used = inputs.get("used_store_html")
            if used:
                candidates.append(used)
            for key in (
                "store_html_files",
                "table_html_files",
                "menu_html_files",
                "menu_party_html_files",
                "menu_drink_html_files",
                "ratings_html_files",
                "review_list_pages",
                "review_detail_pages",
            ):
                files = inputs.get(key)
                if isinstance(files, list):
                    candidates.extend([str(path) for path in files if path])
    for path_str in candidates:
        try:
            path = Path(path_str)
        except TypeError:
            continue
        if not path.exists():
            continue
        try:
            ts = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
            return ts.isoformat()
        except OSError:
            continue
    return None


def _load_template(path: Path) -> Dict[str, Any]:
    raw = _strip_comments(path.read_text(encoding="utf-8")).strip()
    if raw.startswith("const"):
        raw = raw.split("=", 1)[-1].strip()
    raw = re.sub(r"^\s*const\s+\w+\s*=\s*", "", raw)
    if raw.endswith(";"):
        raw = raw[:-1]
    raw = raw.replace("'", '"')
    raw = re.sub(r'([{\s,])([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', raw)
    raw = re.sub(r",\s*([}\]])", r"\1", raw)
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        raw = re.sub(
            r"(^\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:",
            r'\1"\2":',
            raw,
            flags=re.MULTILINE,
        )
        return json.loads(raw)


def _strip_comments(text: str) -> str:
    out: List[str] = []
    in_single = False
    in_double = False
    i = 0
    length = len(text)
    while i < length:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < length else ""
        if not in_single and not in_double and ch == "/" and nxt == "/":
            while i < length and text[i] != "\n":
                i += 1
            continue
        if not in_single and not in_double and ch == "/" and nxt == "*":
            i += 2
            while i + 1 < length and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i += 2
            continue
        if ch == '"' and not in_single:
            in_double = not in_double
        elif ch == "'" and not in_double:
            in_single = not in_single
        out.append(ch)
        i += 1
    return "".join(out)


def _infer_tabelog_seats(table_data: Any) -> List[Dict[str, Any]]:
    if not isinstance(table_data, dict):
        return []

    seats: List[Dict[str, Any]] = []
    seen = set()
    for text in _collect_table_seat_texts(table_data):
        for seat_type in _extract_seat_types_from_text(text):
            if seat_type in seen:
                continue
            seen.add(seat_type)
            seats.append({"type": seat_type, "url": None})
    return seats


def _collect_table_seat_texts(table_data: Dict[str, Any]) -> List[str]:
    texts: List[str] = []
    for table in table_data.get("tables") or []:
        if not isinstance(table, dict):
            continue
        for row in table.get("rows") or []:
            if not isinstance(row, dict):
                continue
            header = " ".join(
                cell.get("text") or ""
                for cell in (row.get("headers") or [])
                if isinstance(cell, dict)
            ).strip()
            value = " ".join(
                cell.get("text") or ""
                for cell in (row.get("values") or [])
                if isinstance(cell, dict)
            ).strip()
            merged = " ".join(part for part in (header, value) if part).strip()
            if merged:
                texts.append(merged)
    for definition_list in table_data.get("definition_lists") or []:
        if not isinstance(definition_list, dict):
            continue
        for pair in definition_list.get("pairs") or []:
            if not isinstance(pair, dict):
                continue
            merged = " ".join(
                part for part in (pair.get("term"), pair.get("description")) if part
            ).strip()
            if merged:
                texts.append(merged)
    return texts


def _extract_seat_types_from_text(text: str) -> List[str]:
    if not text:
        return []

    matched: List[str] = []
    normalized = re.sub(r"\s+", " ", text)
    for seat_type, keywords in SEAT_KEYWORD_RULES:
        pattern = SEAT_NEGATIVE_PATTERNS.get(seat_type)
        if pattern and pattern.search(normalized):
            continue
        if any(keyword in normalized for keyword in keywords):
            matched.append(seat_type)
    return matched


def _resolve_template(template: Dict[str, Any], data_by_file: Dict[str, Any]) -> Dict[str, Any]:
    return _resolve_node(template, data_by_file, None, None, True)


def _resolve_node(
    node: Any,
    data_by_file: Dict[str, Any],
    list_root: Optional[Tuple[str, Tuple[str, ...]]],
    list_item: Optional[Any],
    expand_lists: bool,
) -> Any:
    if isinstance(node, str):
        return _resolve_value(node, data_by_file, list_root, list_item)

    if isinstance(node, dict):
        return {
            key: _resolve_node(value, data_by_file, list_root, list_item, expand_lists)
            for key, value in node.items()
        }

    if isinstance(node, list):
        if not node:
            return []
        if not expand_lists:
            return [
                _resolve_node(item, data_by_file, list_root, list_item, False)
                for item in node
            ]
        return _resolve_array(node[0], data_by_file)

    return node


def _resolve_array(template_item: Any, data_by_file: Dict[str, Any]) -> List[Any]:
    path_refs = _collect_refs(template_item)
    if not path_refs:
        return []
    roots = _detect_list_roots(path_refs, data_by_file)
    if not roots:
        return [_resolve_node(template_item, data_by_file, None, None, False)]

    items: List[Any] = []
    for file_name, root_segments in roots:
        root_list = _get_list_value(data_by_file.get(file_name), root_segments)
        if not isinstance(root_list, list):
            continue
        for entry in root_list:
            items.append(
                _resolve_node(
                    template_item,
                    data_by_file,
                    (file_name, root_segments),
                    entry,
                    False,
                )
            )
    return items


def _collect_refs(node: Any) -> List[str]:
    refs: List[str] = []
    if isinstance(node, str):
        if ".json/" in node:
            refs.append(node)
        return refs
    if isinstance(node, dict):
        for value in node.values():
            refs.extend(_collect_refs(value))
        return refs
    if isinstance(node, list):
        for value in node:
            refs.extend(_collect_refs(value))
        return refs
    return refs


def _detect_list_roots(
    refs: Iterable[str], data_by_file: Dict[str, Any]
) -> List[Tuple[str, Tuple[str, ...]]]:
    roots: List[Tuple[str, Tuple[str, ...]]] = []
    seen = set()
    for ref in refs:
        for file_name, path in _extract_json_refs(ref):
            data = data_by_file.get(file_name)
            if data is None:
                continue
            segments = _split_path(path)
            for root in _find_list_roots(data, segments):
                key = (file_name, tuple(root))
                if key in seen:
                    continue
                seen.add(key)
                roots.append(key)
    return roots


def _find_list_roots(data: Any, segments: List[str]) -> List[List[str]]:
    roots: List[List[str]] = []
    current = data
    prefix: List[str] = []
    for seg in segments:
        is_list = seg.endswith("[]")
        key = seg[:-2] if is_list else seg
        if isinstance(current, dict):
            current = current.get(key)
        else:
            return roots
        prefix.append(key)
        if is_list or isinstance(current, list):
            if isinstance(current, list):
                roots.append(prefix.copy())
                current = current[0] if current else None
            else:
                return roots
    return roots


def _resolve_value(
    text: str,
    data_by_file: Dict[str, Any],
    list_root: Optional[Tuple[str, Tuple[str, ...]]],
    list_item: Optional[Any],
) -> Any:
    refs = _extract_json_refs(text)
    if not refs:
        return text

    # Special case for menu type hint
    if "menu_pages.party_menu" in text and "menu_pages.menu" in text:
        inferred = _infer_menu_type_from_context(list_root, list_item)
        if inferred:
            return inferred
        return None

    file_name, path = refs[0]
    data = data_by_file.get(file_name)
    if data is None:
        return None

    if list_root and list_root[0] == file_name:
        if list_root[1] and list_root[1][-1] == "menu" and "menu_pages.party_menu" in path:
            path = path.replace("menu_pages.party_menu", "menu_pages.menu")
        elif list_root[1] and list_root[1][-1] == "party_menu" and "menu_pages.menu" in path:
            path = path.replace("menu_pages.menu", "menu_pages.party_menu")
        elif list_root[1] and list_root[1][-1] == "drink_menu" and "menu_pages.menu" in path:
            path = path.replace("menu_pages.menu", "menu_pages.drink_menu")

    segments = _split_path(path)
    if list_root and list_root[0] == file_name:
        root_segments = list_root[1]
        normalized_segments = [
            seg[:-2] if seg.endswith("[]") else seg for seg in segments
        ]
        if normalized_segments[: len(root_segments)] == list(root_segments):
            return _resolve_from_item(list_item, segments[len(root_segments) :])

    return _resolve_from_item(data, segments)


def _resolve_from_item(base: Any, segments: List[str]) -> Any:
    current = base
    for seg in segments:
        is_list = seg.endswith("[]")
        key = seg[:-2] if is_list else seg
        if isinstance(current, dict):
            current = current.get(key)
        else:
            return None
        if is_list:
            if not isinstance(current, list):
                return None
            current = _first_non_null(current)
    return current


def _first_non_null(items: List[Any]) -> Any:
    for item in items:
        if item is not None:
            return item
    return None


def _as_text(value: Any) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, str):
        text = value.strip()
        return text or None
    text = str(value).strip()
    return text or None


def _get_list_value(data: Any, segments: Tuple[str, ...]) -> Any:
    current = data
    for seg in segments:
        if isinstance(current, dict):
            current = current.get(seg)
        else:
            return None
    return current


def _extract_json_refs(text: str) -> List[Tuple[str, str]]:
    return [(match.group(1), match.group(2)) for match in RE_JSON_REF.finditer(text)]


def _infer_menu_type_from_context(
    list_root: Optional[Tuple[str, Tuple[str, ...]]],
    list_item: Optional[Any],
) -> Optional[str]:
    if not list_root or not list_root[1]:
        return None

    root_name = list_root[1][-1]
    if root_name not in {"menu", "party_menu", "drink_menu"}:
        return None

    price = _as_text(_resolve_from_item(list_item, ["price"]))
    image_url = _as_text(_resolve_from_item(list_item, ["image_url"]))
    has_price = bool(price)
    has_image = bool(image_url)

    if not has_price and not has_image:
        return "info"

    if root_name == "party_menu":
        return "party"
    if root_name == "drink_menu":
        return "drink"
    return "food"


def _split_path(path: str) -> List[str]:
    return [segment for segment in path.split(".") if segment]


if __name__ == "__main__":
    main()
