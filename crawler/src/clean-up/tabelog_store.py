from __future__ import annotations

import json
import re
from hashlib import sha256
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover
    BeautifulSoup = None


RE_STORE_ID = re.compile(r"/(\d{6,})/?$")
RE_WHITESPACE = re.compile(r"\s+")


def extract_tabelog_store(files: List[Path]) -> Dict[str, Any]:
    store_html_files = sorted(
        file for file in files if file.name == "store.html" and file.suffix == ".html"
    )

    data: Dict[str, Any] = {}
    used_file: Optional[Path] = None
    for file_path in store_html_files:
        html = _read_text(file_path)
        payload = extract_tabelog_store_from_html(html)
        if payload:
            data = payload
            used_file = file_path
            break

    counts = _count_sections(data)
    return {
        "store": data,
        "stats": {
            "input_pages": len(store_html_files),
            "store_html_files": len(store_html_files),
            "from_html": 1 if data else 0,
            "counts": counts,
        },
        "inputs": {
            "store_html_files": [str(path) for path in store_html_files],
            "used_store_html": str(used_file) if used_file else None,
        },
    }


def extract_tabelog_store_from_html(html: str) -> Dict[str, Any]:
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
    page = _extract_page_info(soup, html)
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
    pr_comment = _extract_pr_comment(soup)
    instagram = _extract_instagram(soup)
    genre = _extract_genre(soup)
    payment = _extract_payment(soup)
    tags = _extract_tags(soup)
    opening_hours_raw = _extract_opening_hours_raw(soup)
    opened_date = _extract_opened_date(soup)
    store_operational = _extract_store_operational(soup)
    header_title = _extract_header_title(soup)
    store_name = _extract_store_name(soup)
    restaurant_jsonld = _extract_restaurant_jsonld(jsonld)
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
            "descript": pr_comment.get("descript"),
            "descript_html": pr_comment.get("descript_html"),
            "sub_descript": pr_comment.get("sub_descript"),
            "sub_descript_html": pr_comment.get("sub_descript_html"),
            "insta": instagram,
            "genre": genre,
            "payment": payment,
            "tags": tags,
            "opening_hours_raw": opening_hours_raw,
            "opened_date": opened_date,
            "store_operational": store_operational,
            "header_title": header_title,
            "store_name": store_name,
            "address": restaurant_jsonld.get("address"),
            "latitude": restaurant_jsonld.get("latitude"),
            "longitude": restaurant_jsonld.get("longitude"),
            "price_range": restaurant_jsonld.get("price_range"),
            "telephone": restaurant_jsonld.get("telephone"),
            "aggregate_rating": restaurant_jsonld.get("aggregate_rating"),
            "tabelog_store_id": page.get("store_id"),
            "full_text": full_text,
        }
    )

    return base_payload


def _extract_header_title(soup: BeautifulSoup) -> Optional[str]:
    node = soup.select_one(".p-header__title h1") or soup.select_one(".p-header__title")
    if not node:
        return None

    return _normalize_text(node.get_text(" ", strip=True))


def _extract_store_name(soup: BeautifulSoup) -> Optional[str]:
    header_title = _extract_header_title(soup)
    if not header_title:
        return None

    name = re.split(r"\s+-\s+", header_title, maxsplit=1)[0]
    return _normalize_text(name)


def _extract_restaurant_jsonld(jsonld_items: List[Dict[str, Any]]) -> Dict[str, Any]:
    for item in jsonld_items:
        parsed = item.get("parsed")
        restaurant = _find_restaurant_jsonld_node(parsed)
        if not restaurant:
            continue

        address = restaurant.get("address")
        geo = restaurant.get("geo") if isinstance(restaurant.get("geo"), dict) else {}
        aggregate_rating = (
            restaurant.get("aggregateRating")
            if isinstance(restaurant.get("aggregateRating"), dict)
            else None
        )

        return {
            "address": address if isinstance(address, dict) else None,
            "latitude": geo.get("latitude"),
            "longitude": geo.get("longitude"),
            "price_range": _normalize_text(restaurant.get("priceRange"))
            if isinstance(restaurant.get("priceRange"), str)
            else restaurant.get("priceRange"),
            "telephone": _normalize_text(restaurant.get("telephone"))
            if isinstance(restaurant.get("telephone"), str)
            else restaurant.get("telephone"),
            "aggregate_rating": aggregate_rating,
        }

    return {
        "address": None,
        "latitude": None,
        "longitude": None,
        "price_range": None,
        "telephone": None,
        "aggregate_rating": None,
    }


def _find_restaurant_jsonld_node(parsed: Any) -> Optional[Dict[str, Any]]:
    if isinstance(parsed, dict):
        if _is_restaurant_jsonld(parsed):
            return parsed
        for value in parsed.values():
            found = _find_restaurant_jsonld_node(value)
            if found:
                return found
        return None

    if isinstance(parsed, list):
        for item in parsed:
            found = _find_restaurant_jsonld_node(item)
            if found:
                return found

    return None


def _is_restaurant_jsonld(node: Dict[str, Any]) -> bool:
    node_type = node.get("@type")
    if isinstance(node_type, list):
        return "Restaurant" in node_type
    return node_type == "Restaurant"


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


def _extract_pr_comment(soup: BeautifulSoup) -> Dict[str, Optional[str]]:
    title_node = soup.select_one(".pr-comment-title.js-pr-title") or soup.select_one(
        ".pr-comment-title"
    )
    sub_node = soup.select_one(".pr-comment__first")
    return {
        "descript": _normalize_text(title_node.get_text(" ", strip=True))
        if title_node
        else None,
        "descript_html": str(title_node) if title_node else None,
        "sub_descript": _normalize_text(sub_node.get_text(" ", strip=True))
        if sub_node
        else None,
        "sub_descript_html": str(sub_node) if sub_node else None,
    }


def _extract_instagram(soup: BeautifulSoup) -> Optional[str]:
    node = soup.select_one(".rstinfo-sns-instagram")
    if not node:
        return None
    if node.name == "a":
        return node.get("href")
    link = node.find("a")
    return link.get("href") if link else None


def _extract_genre(soup: BeautifulSoup) -> List[str]:
    genres: List[str] = []
    table = soup.select_one("table.c-table.c-table--form.rstinfo-table__table")
    if not table:
        return genres
    for row in table.find_all("tr"):
        header = row.find("th")
        if not header:
            continue
        if _normalize_text(header.get_text(" ", strip=True)) != "ジャンル":
            continue
        cell = row.find("td")
        if not cell:
            break
        for span in cell.find_all("span"):
            text = _normalize_text(span.get_text(" ", strip=True))
            if not text:
                continue
            for item in text.split("、"):
                cleaned = _normalize_text(item)
                if cleaned:
                    genres.append(cleaned)
        break
    return genres


def _extract_payment(soup: BeautifulSoup) -> List[str]:
    payments: List[str] = []
    table = soup.select_one("table.c-table.c-table--form.rstinfo-table__table")
    if not table:
        return payments
    for row in table.find_all("tr"):
        header = row.find("th")
        if not header:
            continue
        if _normalize_text(header.get_text(" ", strip=True)) != "支払い方法":
            continue
        cell = row.find("td")
        if not cell:
            break
        p_nodes = cell.find_all("p")
        if p_nodes:
            for node in p_nodes:
                text = _normalize_text(node.get_text(" ", strip=True))
                if text:
                    payments.append(text)
        else:
            for node in cell.find_all(["span", "em"]):
                text = _normalize_text(node.get_text(" ", strip=True))
                if text:
                    payments.append(text)
        break
    return payments


def _extract_tags(soup: BeautifulSoup) -> List[str]:
    items: List[str] = []
    for node in soup.select(".rstdtl-rich-featurewords__list .rstdtl-rich-featurewords__item"):
        text = _normalize_text(node.get_text(" ", strip=True))
        if text:
            items.append(text)
    return items


def _extract_opening_hours_raw(soup: BeautifulSoup) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for entry in soup.select(".rstinfo-table__business-list .rstinfo-table__business-item"):
        title_node = entry.select_one(".rstinfo-table__business-title")
        date_text = _normalize_text(title_node.get_text(" ", strip=True)) if title_node else None
        value_items: List[Dict[str, Optional[str]]] = []
        for detail in entry.select(".rstinfo-table__business-dtl-text"):
            lo_node = detail.find("p")
            time_text = _normalize_text(detail.get_text(" ", strip=True))
            lo_text = _normalize_text(lo_node.get_text(" ", strip=True)) if lo_node else None
            if lo_text and time_text:
                time_text = _normalize_text(time_text.replace(lo_text, ""))
            if time_text or lo_text:
                value_items.append({"time": time_text, "lo": lo_text})
        if not date_text and not value_items:
            continue
        items.append({"date": date_text, "value": value_items})
    return items


def _extract_opened_date(soup: BeautifulSoup) -> Optional[str]:
    node = soup.select_one(".rstinfo-opened-date")
    if not node:
        return None
    return _normalize_text(node.get_text(" ", strip=True))


def _extract_store_operational(soup: BeautifulSoup) -> Dict[str, Any]:
    rows = _extract_rstinfo_table_rows(soup)
    if not rows:
        return {}

    reservation = _build_status_detail_payload(_find_operational_value(rows, "予約可否"))
    private_room = _build_status_detail_payload(_find_operational_value(rows, "個室"))
    charter = _build_status_detail_payload(_find_operational_value(rows, "貸切"))
    smoking = _build_status_detail_payload(_find_operational_value(rows, "禁煙・喫煙"))

    return {
        "reservation": reservation,
        "charge": _find_operational_value(rows, "サービス料・チャージ"),
        "seat_count": _extract_first_integer(_find_operational_value(rows, "席数")),
        "seat_count_text": _find_operational_value(rows, "席数"),
        "max_reservation_party_size": _extract_first_integer(
            _find_operational_value(rows, "最大予約可能人数")
        ),
        "max_reservation_party_size_text": _find_operational_value(
            rows, "最大予約可能人数"
        ),
        "private_room": private_room,
        "charter": charter,
        "smoking": smoking,
        "parking": _find_operational_value(rows, "駐車場"),
        "space_facilities": _split_operational_list(
            _find_operational_value(rows, "空間・設備")
        ),
        "service_features": _split_operational_list(
            _find_operational_value(rows, "サービス")
        ),
    }


def _extract_rstinfo_table_rows(soup: BeautifulSoup) -> Dict[str, str]:
    rows: Dict[str, str] = {}
    target_headers = {
        _normalize_operational_header(header)
        for header in (
            "予約可否",
            "サービス料・チャージ",
            "席数",
            "最大予約可能人数",
            "個室",
            "貸切",
            "禁煙・喫煙",
            "駐車場",
            "空間・設備",
            "サービス",
        )
    }

    for table in soup.find_all("table"):
        table_rows: Dict[str, str] = {}
        matched = False
        for row in table.find_all("tr"):
            header = row.find("th")
            cell = row.find("td")
            if not header or not cell:
                continue
            key = _normalize_operational_header(header.get_text(" ", strip=True))
            value = _normalize_text(cell.get_text(" ", strip=True))
            if key and value:
                table_rows[key] = value
                if key in target_headers:
                    matched = True
        if matched:
            rows.update(table_rows)

    return rows


def _normalize_operational_header(value: Optional[str]) -> Optional[str]:
    text = _normalize_text(value)
    if not text:
        return None
    return re.sub(r"\s+", "", text)


def _find_operational_value(rows: Dict[str, str], header: str) -> Optional[str]:
    normalized_header = _normalize_operational_header(header)
    if not normalized_header:
        return None
    if normalized_header in rows:
        return rows[normalized_header]
    for key, value in rows.items():
        if normalized_header in key or key in normalized_header:
            return value

    return None


def _build_status_detail_payload(value: Optional[str]) -> Optional[Dict[str, Optional[str]]]:
    text = _normalize_text(value)
    if not text:
        return None

    status = text
    detail = None
    match = re.match(r"^([^（\(]+?)(?:[（\(](.*?)[）\)])?$", text)
    if match:
        status = _normalize_text(match.group(1)) or text
        detail = _normalize_text(match.group(2))

    return {
        "status": status,
        "detail": detail,
        "raw": text,
    }


def _extract_first_integer(value: Optional[str]) -> Optional[int]:
    text = _normalize_text(value)
    if not text:
        return None
    match = re.search(r"(\d+)", text)
    if not match:
        return None
    try:
        return int(match.group(1))
    except ValueError:
        return None


def _split_operational_list(value: Optional[str]) -> List[str]:
    text = _normalize_text(value)
    if not text:
        return []

    parts = re.split(r"[、,，／/]", text)
    items: List[str] = []
    for part in parts:
        cleaned = _normalize_text(part)
        if cleaned:
            items.append(cleaned)
    return items


def _extract_page_info(soup: BeautifulSoup, html: str) -> Dict[str, Any]:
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

    store_id = _extract_store_id(canonical or og_url)

    return {
        "title": _normalize_text(title),
        "canonical_url": canonical,
        "og_url": og_url,
        "store_id": store_id,
        "lang": html_tag.get("lang") if html_tag else None,
        "body_id": body_tag.get("id") if body_tag else None,
        "body_class": _normalize_attrs(body_tag.attrs).get("class") if body_tag else None,
        "html_attrs": _normalize_attrs(html_tag.attrs) if html_tag else {},
    }


def _extract_store_id(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    match = RE_STORE_ID.search(url)
    return match.group(1) if match else None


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


def _extract_with_regex(html: str) -> Dict[str, Any]:
    payload: Dict[str, Any] = {}
    title_match = re.search(r"<title>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    if title_match:
        payload["page"] = {"title": _normalize_text(title_match.group(1))}

    canonical_match = re.search(
        r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)["\']',
        html,
        re.IGNORECASE,
    )
    og_url_match = re.search(
        r'<meta[^>]+property=["\']og:url["\'][^>]+content=["\']([^"\']+)["\']',
        html,
        re.IGNORECASE,
    )
    if "page" not in payload:
        payload["page"] = {}
    if canonical_match:
        payload["page"]["canonical_url"] = _normalize_text(canonical_match.group(1))
    if og_url_match:
        payload["page"]["og_url"] = _normalize_text(og_url_match.group(1))
    store_id = _extract_store_id(
        payload["page"].get("canonical_url") or payload["page"].get("og_url")
    )
    if store_id:
        payload["page"]["store_id"] = store_id

    header_title_match = re.search(
        r'<div[^>]+class="[^"]*p-header__title[^"]*"[^>]*>.*?<h1[^>]*>(.*?)</h1>',
        html,
        re.IGNORECASE | re.DOTALL,
    )
    if header_title_match:
        header_title = _normalize_text(re.sub(r"<[^>]+>", " ", header_title_match.group(1)))
        payload["header_title"] = header_title
        if header_title:
            payload["store_name"] = _normalize_text(
                re.split(r"\s+-\s+", header_title, maxsplit=1)[0]
            )

    opened_match = re.search(
        r'class="rstinfo-opened-date"[^>]*>(.*?)</',
        html,
        re.IGNORECASE | re.DOTALL,
    )
    if opened_match:
        payload["opened_date"] = _normalize_text(opened_match.group(1))

    jsonld_blocks = re.findall(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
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
    restaurant_jsonld = _extract_restaurant_jsonld(jsonld_items)
    payload["address"] = restaurant_jsonld.get("address")
    payload["latitude"] = restaurant_jsonld.get("latitude")
    payload["longitude"] = restaurant_jsonld.get("longitude")
    payload["price_range"] = restaurant_jsonld.get("price_range")
    payload["telephone"] = restaurant_jsonld.get("telephone")
    payload["aggregate_rating"] = restaurant_jsonld.get("aggregate_rating")
    if "page" in payload and isinstance(payload["page"], dict):
        payload["tabelog_store_id"] = payload["page"].get("store_id")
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
