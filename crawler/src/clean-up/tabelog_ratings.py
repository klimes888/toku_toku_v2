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


RE_WHITESPACE = re.compile(r"\s+")


def extract_tabelog_ratings(files: List[Path]) -> Dict[str, Any]:
    ratings_files = sorted(
        file for file in files if file.name == "ratings.html" and file.suffix == ".html"
    )

    data: Dict[str, Any] = {}
    used_file: Optional[Path] = None
    for file_path in ratings_files:
        html = _read_text(file_path)
        payload = extract_ratings_from_html(html)
        if payload:
            data = payload
            used_file = file_path
            break

    counts = _count_sections(data)
    return {
        "ratings": data,
        "stats": {
            "input_pages": len(ratings_files),
            "ratings_html_files": len(ratings_files),
            "from_html": 1 if data else 0,
            "counts": counts,
        },
        "inputs": {
            "ratings_html_files": [str(path) for path in ratings_files],
            "used_ratings_html": str(used_file) if used_file else None,
        },
    }


def extract_ratings_from_html(html: str) -> Dict[str, Any]:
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
    budget_distribution = _extract_budget_distribution(soup)
    rating = _extract_rating_summary(soup)
    assessment_distribution = _extract_assessment_distribution(soup)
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
            "budget_distribution": budget_distribution,
            "rating": rating,
            "assessment_distribution": assessment_distribution,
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


def _extract_budget_distribution(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.select(".ratings-contents__item--budget"):
        rate_node = node.select_one(".ratings-contents__item-rate--budget")
        num_node = node.select_one(".ratings-contents__item-num")
        num_strong = node.select_one(".ratings-contents__item-num-strong")
        items.append(
            {
                "rate": _normalize_text(rate_node.get_text(" ", strip=True))
                if rate_node
                else None,
                "num": _normalize_text(num_strong.get_text(" ", strip=True))
                if num_strong
                else None,
                "rate_html": str(rate_node) if rate_node else None,
                "num_html": str(num_node) if num_node else None,
            }
        )
    return items


def _extract_rating_summary(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for box in soup.select(".ratings-contents__box"):
        title_node = box.select_one(".ratings-contents__title")
        title_text = _normalize_text(title_node.get_text(" ", strip=True)) if title_node else None
        for row in box.select(".ratings-contents__table"):
            for term in row.select(".ratings-contents__table-txt"):
                value_node = term.find_next_sibling(class_="ratings-contents__table-score")
                items.append(
                    {
                        "title": _normalize_text(term.get_text(" ", strip=True)),
                        "value": _normalize_text(value_node.get_text(" ", strip=True))
                        if value_node
                        else None,
                        "section": title_text,
                    }
                )
    return items


def _extract_assessment_distribution(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for node in soup.select(".ratings-contents__item"):
        score_node = node.select_one(".ratings-contents__item-score")
        num_node = node.select_one(".ratings-contents__item-num-strong")
        if not score_node and not num_node:
            continue
        items.append(
            {
                "target": _normalize_text(score_node.get_text(" ", strip=True))
                if score_node
                else None,
                "score": _normalize_text(num_node.get_text(" ", strip=True))
                if num_node
                else None,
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


def _count_sections(payload: Dict[str, Any]) -> Dict[str, int]:
    def _count(value: Any) -> int:
        return len(value) if isinstance(value, list) else 0

    if not payload:
        return {}

    return {
        "meta": _count(payload.get("meta")),
        "link_tags": _count(payload.get("link_tags")),
        "scripts": _count(payload.get("scripts")),
        "jsonld": _count(payload.get("jsonld")),
        "headings": _count(payload.get("headings")),
        "tables": _count(payload.get("tables")),
        "definition_lists": _count(payload.get("definition_lists")),
        "lists": _count(payload.get("lists")),
        "images": _count(payload.get("images")),
        "links": _count(payload.get("links")),
        "forms": _count(payload.get("forms")),
        "inputs": _count(payload.get("inputs")),
        "buttons": _count(payload.get("buttons")),
        "data_attributes": _count(payload.get("data_attributes")),
    }
