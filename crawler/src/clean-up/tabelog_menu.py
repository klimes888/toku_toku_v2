from __future__ import annotations

import json
import re
from hashlib import sha256
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_MENU_PARTY_DETAIL = re.compile(r"^menu_party_detail_\\d+\\.html$")
RE_WHITESPACE = re.compile(r"\\s+")


def extract_tabelog_menu(files: List[Path]) -> Dict[str, Any]:
    food_files = sorted(
        file for file in files if file.name == "menu.html" and file.suffix == ".html"
    )
    party_files = sorted(
        file for file in files if file.name == "menu_party.html" and file.suffix == ".html"
    )
    drink_files = sorted(
        file for file in files if file.name == "menu_drink.html" and file.suffix == ".html"
    )
    party_detail_files = sorted(
        file for file in files if RE_MENU_PARTY_DETAIL.match(file.name or "")
    )

    food_payload, food_used = _extract_first(food_files)
    party_payload, party_used = _extract_first(party_files)
    drink_payload, drink_used = _extract_first(drink_files)
    party_menu_items: List[Dict[str, Any]] = []
    menu_items: List[Dict[str, Any]] = []
    drink_menu_items: List[Dict[str, Any]] = []
    if party_used:
        party_html = _read_text(party_used)
        party_menu_items = _extract_party_menu_items(party_html)
    if food_used:
        food_html = _read_text(food_used)
        menu_items = _extract_general_menu_items(food_html)
    if drink_used:
        drink_html = _read_text(drink_used)
        drink_menu_items = _extract_general_menu_items(drink_html)

    party_detail_payloads: List[Dict[str, Any]] = []
    for file_path in party_detail_files:
        html = _read_text(file_path)
        detail_payload = extract_menu_page_from_html(html)
        if not detail_payload:
            continue
        detail_payload["source_file"] = str(file_path)
        party_detail_payloads.append(detail_payload)

    counts = _count_sections_aggregate(
        {
            "food": food_payload,
            "party": party_payload,
            "drink": drink_payload,
            "party_details": party_detail_payloads,
        }
    )

    return {
        "menu": {
            "food": food_payload,
            "party": party_payload,
            "drink": drink_payload,
            "party_details": party_detail_payloads,
            "party_menu": party_menu_items,
            "menu": menu_items,
            "drink_menu": drink_menu_items,
        },
        "stats": {
            "input_pages": len(food_files)
            + len(party_files)
            + len(drink_files)
            + len(party_detail_files),
            "menu_html_files": len(food_files),
            "menu_party_html_files": len(party_files),
            "menu_drink_html_files": len(drink_files),
            "menu_party_detail_html_files": len(party_detail_files),
            "from_html": 1 if any([food_payload, party_payload, drink_payload]) else 0,
            "party_menu_items": len(party_menu_items),
            "menu_items": len(menu_items),
            "drink_menu_items": len(drink_menu_items),
            "counts": counts,
        },
        "inputs": {
            "menu_html_files": [str(path) for path in food_files],
            "menu_party_html_files": [str(path) for path in party_files],
            "menu_drink_html_files": [str(path) for path in drink_files],
            "menu_party_detail_html_files": [str(path) for path in party_detail_files],
            "used_menu_html": str(food_used) if food_used else None,
            "used_menu_party_html": str(party_used) if party_used else None,
            "used_menu_drink_html": str(drink_used) if drink_used else None,
        },
    }


def _extract_first(files: List[Path]) -> tuple[Dict[str, Any], Optional[Path]]:
    for file_path in files:
        html = _read_text(file_path)
        payload = extract_menu_page_from_html(html)
        if payload:
            payload["source_file"] = str(file_path)
            return payload, file_path
    return {}, None


def extract_menu_page_from_html(html: str) -> Dict[str, Any]:
    if not html:
        return {}

    base_payload: Dict[str, Any] = {
        "raw_html": {
            "length": len(html),
            "sha256": sha256(html.encode("utf-8", errors="ignore")).hexdigest(),
        }
    }

    if BeautifulSoup is None:
        base_payload.update(_extract_with_regex(html))
        return base_payload

    soup = BeautifulSoup(html, "html.parser")
    page = _extract_page_info(soup)
    meta = _extract_meta_tags(soup)
    link_tags = _extract_link_tags(soup)
    scripts = _extract_scripts(soup)
    jsonld = _extract_jsonld_from_soup(soup)
    headings = _extract_headings(soup)
    tables = _extract_tables(soup)
    definition_lists = _extract_definition_lists(soup)
    lists = _extract_lists(soup)
    images = _extract_images(soup)
    links = _extract_links(soup)
    forms = _extract_forms(soup)
    inputs = _extract_inputs(soup)
    buttons = _extract_buttons(soup)
    data_attributes = _extract_data_attributes(soup)
    full_text = _normalize_text(soup.get_text(" ", strip=True))

    base_payload.update(
        {
            "page": page,
            "meta": meta,
            "link_tags": link_tags,
            "scripts": scripts,
            "jsonld": jsonld,
            "headings": headings,
            "tables": tables,
            "definition_lists": definition_lists,
            "lists": lists,
            "images": images,
            "links": links,
            "forms": forms,
            "inputs": inputs,
            "buttons": buttons,
            "data_attributes": data_attributes,
            "full_text": full_text,
        }
    )

    return base_payload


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


def _normalize_attrs(attrs: Dict[str, Any]) -> Dict[str, Any]:
    normalized: Dict[str, Any] = {}
    for key, value in (attrs or {}).items():
        if isinstance(value, (list, tuple)):
            normalized[key] = [str(item) for item in value]
        elif value is None:
            normalized[key] = None
        else:
            normalized[key] = str(value)
    return normalized


def _extract_page_info(soup: BeautifulSoup) -> Dict[str, Any]:
    html_tag = soup.find("html")
    body_tag = soup.find("body")
    title = soup.title.string.strip() if soup.title and soup.title.string else None
    canonical = None
    canonical_node = soup.select_one("link[rel='canonical']")
    if canonical_node and canonical_node.get("href"):
        canonical = canonical_node.get("href")

    og_url = None
    og_node = soup.select_one("meta[property='og:url']")
    if og_node and og_node.get("content"):
        og_url = og_node.get("content")

    return {
        "title": _normalize_text(title),
        "canonical_url": canonical,
        "og_url": og_url,
        "lang": html_tag.get("lang") if html_tag else None,
        "body_id": body_tag.get("id") if body_tag else None,
        "body_class": _normalize_attrs(body_tag.attrs).get("class") if body_tag else None,
        "html_attrs": _normalize_attrs(html_tag.attrs) if html_tag else {},
    }


def _extract_meta_tags(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    meta_tags: List[Dict[str, Any]] = []
    for node in soup.find_all("meta"):
        meta_tags.append(_normalize_attrs(node.attrs))
    return meta_tags


def _extract_link_tags(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("link"):
        payload = _normalize_attrs(node.attrs)
        payload["text"] = _normalize_text(node.get_text(" ", strip=True))
        items.append(payload)
    return items


def _extract_scripts(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("script"):
        payload = _normalize_attrs(node.attrs)
        text = node.string or node.get_text()
        payload["text"] = text.strip() if text else None
        payload["text_length"] = len(payload["text"]) if payload["text"] else 0
        items.append(payload)
    return items


def _extract_jsonld_from_soup(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("script", attrs={"type": "application/ld+json"}):
        raw = node.string or node.get_text() or ""
        raw = raw.strip()
        if not raw:
            continue
        parsed = _safe_json_load(raw)
        item = {
            "raw": raw,
            "parsed": parsed,
            "parsed_ok": parsed is not None,
        }
        if isinstance(parsed, dict) and "@type" in parsed:
            item["type"] = parsed.get("@type")
        items.append(item)
    return items


def _safe_json_load(raw: str) -> Optional[Any]:
    try:
        return json.loads(raw)
    except Exception:  # pylint: disable=broad-except
        return None


def _extract_headings(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for level in range(1, 7):
        for node in soup.find_all(f"h{level}"):
            items.append(
                {
                    "tag": f"h{level}",
                    "text": _normalize_text(node.get_text(" ", strip=True)),
                    "attrs": _normalize_attrs(node.attrs),
                }
            )
    return items


def _extract_tables(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    tables: List[Dict[str, Any]] = []
    for idx, table in enumerate(soup.find_all("table"), start=1):
        rows = []
        for row in table.find_all("tr"):
            headers = [
                _cell_payload(cell) for cell in row.find_all("th", recursive=False)
            ]
            values = [
                _cell_payload(cell) for cell in row.find_all("td", recursive=False)
            ]
            row_text = _normalize_text(row.get_text(" ", strip=True))
            rows.append(
                {
                    "headers": headers,
                    "values": values,
                    "text": row_text,
                }
            )

        tables.append(
            {
                "index": idx,
                "attrs": _normalize_attrs(table.attrs),
                "caption": _normalize_text(table.caption.get_text(" ", strip=True))
                if table.caption
                else None,
                "rows": rows,
            }
        )
    return tables


def _cell_payload(cell) -> Dict[str, Any]:
    return {
        "text": _normalize_text(cell.get_text(" ", strip=True)),
        "html": str(cell),
        "attrs": _normalize_attrs(cell.attrs),
    }


def _extract_definition_lists(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for idx, dl in enumerate(soup.find_all("dl"), start=1):
        pairs = []
        terms = dl.find_all("dt")
        descs = dl.find_all("dd")
        max_len = max(len(terms), len(descs))
        for offset in range(max_len):
            term = terms[offset] if offset < len(terms) else None
            desc = descs[offset] if offset < len(descs) else None
            pairs.append(
                {
                    "term": _normalize_text(term.get_text(" ", strip=True)) if term else None,
                    "description": _normalize_text(desc.get_text(" ", strip=True))
                    if desc
                    else None,
                    "term_html": str(term) if term else None,
                    "description_html": str(desc) if desc else None,
                }
            )
        items.append(
            {
                "index": idx,
                "attrs": _normalize_attrs(dl.attrs),
                "pairs": pairs,
            }
        )
    return items


def _extract_lists(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for idx, node in enumerate(soup.find_all(["ul", "ol"]), start=1):
        entries = []
        for li in node.find_all("li", recursive=False):
            entries.append(
                {
                    "text": _normalize_text(li.get_text(" ", strip=True)),
                    "html": str(li),
                    "attrs": _normalize_attrs(li.attrs),
                }
            )
        items.append(
            {
                "index": idx,
                "tag": node.name,
                "attrs": _normalize_attrs(node.attrs),
                "items": entries,
            }
        )
    return items


def _extract_images(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("img"):
        payload = _normalize_attrs(node.attrs)
        payload["alt"] = _normalize_text(payload.get("alt"))
        items.append(payload)
    return items


def _extract_links(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("a"):
        payload = _normalize_attrs(node.attrs)
        payload["text"] = _normalize_text(node.get_text(" ", strip=True))
        items.append(payload)
    return items


def _extract_forms(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all("form"):
        payload = _normalize_attrs(node.attrs)
        payload["text"] = _normalize_text(node.get_text(" ", strip=True))
        items.append(payload)
    return items


def _extract_inputs(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all(["input", "textarea", "select", "option"]):
        payload = _normalize_attrs(node.attrs)
        payload["tag"] = node.name
        payload["text"] = _normalize_text(node.get_text(" ", strip=True))
        items.append(payload)
    return items


def _extract_buttons(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all(["button"]):
        payload = _normalize_attrs(node.attrs)
        payload["text"] = _normalize_text(node.get_text(" ", strip=True))
        items.append(payload)
    return items


def _extract_data_attributes(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.find_all(True):
        attrs = node.attrs or {}
        data_attrs = {k: v for k, v in attrs.items() if k.startswith("data-")}
        if not data_attrs:
            continue
        items.append(
            {
                "tag": node.name,
                "attrs": _normalize_attrs(data_attrs),
                "text": _normalize_text(node.get_text(" ", strip=True)),
            }
        )
    return items


def _extract_party_menu_items(html: str) -> List[Dict[str, Any]]:
    if not html or BeautifulSoup is None:
        return []
    soup = BeautifulSoup(html, "html.parser")
    items: List[Dict[str, Any]] = []

    for course in soup.select(".rstdtl-course-list"):
        title_node = course.select_one(".rstdtl-course-list__course-title-text")
        desc_node = course.select_one(".rstdtl-course-list__desc")
        price_node = course.select_one(".rstdtl-course-list__price-num em")
        tax_node = course.select_one(".rstdtl-course-list__price-num-tax")
        emphasis_node = course.select_one(
            ".c-label.c-label--s.rstdtl-course-list__label.rstdtl-course-list__label--emphasis"
        )
        emphasis_text = (
            _normalize_text(emphasis_node.get_text(" ", strip=True)) if emphasis_node else None
        )
        items.append(
            {
                "title": _normalize_text(title_node.get_text(" ", strip=True))
                if title_node
                else None,
                "group": None,
                "group_desc": [],
                "descript": _normalize_text(desc_node.get_text(" ", strip=True))
                if desc_node
                else None,
                "price": _normalize_text(price_node.get_text(" ", strip=True))
                if price_node
                else None,
                "including_tax": _normalize_text(tax_node.get_text(" ", strip=True))
                if tax_node
                else None,
                "all_can_drink": emphasis_text == "飲み放題" if emphasis_text else False,
                "all_can_eat": emphasis_text == "食べ放題" if emphasis_text else False,
                "is_signature": bool(
                    course.select_one(
                        ".rstdtl-course-list__feature-label.rstdtl-course-list__feature-label--recommend"
                    )
                ),
                "popular_rank": 1
                if course.select_one(
                    ".rstdtl-course-list__feature-label.rstdtl-course-list__feature-label--no1"
                )
                else 0,
            }
        )

    return items


def _extract_general_menu_items(html: str) -> List[Dict[str, Any]]:
    if not html or BeautifulSoup is None:
        return []
    soup = BeautifulSoup(html, "html.parser")
    items: List[Dict[str, Any]] = []

    def _hash_url(value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        return sha256(value.encode("utf-8", errors="ignore")).hexdigest()[:16]

    current_group: Optional[str] = None
    current_group_desc: List[Dict[str, Optional[str]]] = []
    tax_text: Optional[str] = None
    tax_node = soup.select_one(".rstdtl-heading__option")
    if tax_node:
        tax_text = _normalize_text(tax_node.get_text(" ", strip=True))

    for node in soup.select(".rstdtl-menu-lst__heading, .rstdtl-menu-lst__contents"):
        if "rstdtl-menu-lst__heading" in (node.get("class") or []):
            title_node = node.select_one(".c-heading3__title.rstdtl-menu-lst__title")
            current_group = (
                _normalize_text(title_node.get_text(" ", strip=True)) if title_node else None
            )
            current_group_desc = []
            for desc_node in node.select(".rstdtl-menu-lst__desc"):
                desc_text = _normalize_text(desc_node.get_text(" ", strip=True))
                if desc_text:
                    current_group_desc.append({"text": desc_text})
            continue

        title_node = node.select_one(".rstdtl-menu-lst__menu-title")
        if not title_node:
            continue
        desc_node = node.select_one(".rstdtl-menu-lst__ex")
        price_node = node.select_one(".rstdtl-menu-lst__price")
        image_link = node.select_one(".rstdtl-menu-lst__img a[href]")
        image_url = image_link.get("href") if image_link else None
        items.append(
            {
                "title": _normalize_text(title_node.get_text(" ", strip=True)),
                "group": current_group,
                "group_desc": [dict(item) for item in current_group_desc],
                "descript": _normalize_text(desc_node.get_text(" ", strip=True))
                if desc_node
                else None,
                "price": _normalize_text(price_node.get_text(" ", strip=True))
                if price_node
                else None,
                "including_tax": tax_text,
                "is_signature": bool(
                    node.select_one(
                        ".rstdtl-menu-lst__feature-label.rstdtl-menu-lst__feature-label--recommend"
                    )
                ),
                "image_url": _hash_url(image_url),
            }
        )

    return items


def _extract_with_regex(html: str) -> Dict[str, Any]:
    payload: Dict[str, Any] = {}
    title_match = re.search(r"<title>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    if title_match:
        payload["page"] = {"title": _normalize_text(title_match.group(1))}

    jsonld_blocks = re.findall(
        r'<script[^>]+type="application/ld\\+json"[^>]*>(.*?)</script>',
        html,
        flags=re.DOTALL,
    )
    jsonld_items = []
    for block in jsonld_blocks:
        raw = block.strip()
        if not raw:
            continue
        parsed = _safe_json_load(raw)
        jsonld_items.append(
            {"raw": raw, "parsed": parsed, "parsed_ok": parsed is not None}
        )
    payload["jsonld"] = jsonld_items
    return payload


def _count_sections_aggregate(payload: Dict[str, Any]) -> Dict[str, int]:
    def _count(value: Any) -> int:
        return len(value) if isinstance(value, list) else 0

    counts: Dict[str, int] = {}
    for key in ("food", "party", "drink"):
        section = payload.get(key) or {}
        counts[key] = _count(section.get("tables")) + _count(section.get("lists"))

    party_details = payload.get("party_details") or []
    counts["party_details"] = len(party_details)
    counts["party_details_tables"] = sum(
        _count(detail.get("tables")) for detail in party_details if isinstance(detail, dict)
    )
    return counts
