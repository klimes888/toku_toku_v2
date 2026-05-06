"""
Parser for Google Maps HTML data
"""
import json
import re
from bs4 import BeautifulSoup
from typing import Optional, Dict, Any, List


def parse_review(html: str) -> Dict[str, Any]:
    """
    Parse a single review HTML element
    """
    soup = BeautifulSoup(html, "html.parser")

    # User name
    name = soup.select_one(".d4r55")
    name = name.text.strip() if name else None

    # Rating
    rating_el = soup.select_one(".kvMYJc")
    rating = None

    if rating_el:
        aria = rating_el.get("aria-label", "")
        # Japanese: "4 つ星" or English: "4 stars"
        m = re.search(r"(\d)", aria)
        if m:
            rating = int(m.group(1))

    # Review text
    review_text = soup.select_one(".wiI7pd")
    review_text = review_text.text.strip() if review_text else None

    # Date
    review_date = soup.select_one(".rsqaWe")
    review_date = review_date.text if review_date else None

    # User info
    guide_el = soup.select_one(".RfnDt")
    local_guide = False
    review_count = None

    if guide_el:
        text = guide_el.get_text(strip=True)

        # Local guide check (Japanese: "ローカルガイド" or English: "Local Guide")
        if "ローカルガイド" in text or "Local Guide" in text or "local guide" in text.lower():
            local_guide = True

        # Review count extraction
        # Japanese: "61 件のクチコミ" or English: "61 reviews"
        m = re.search(r"(\d+)\s*件のクチコミ|(\d+)\s*reviews?", text, re.IGNORECASE)

        if m:
            review_count = int(m.group(1) or m.group(2))

    return {
        "rating": rating,
        "user": {
            "name": name,
            "local_guide": local_guide,
            "review_count": review_count
        },
        "review_text": review_text,
        "review_date": review_date
    }


def parse_popular_times(html: str) -> Optional[Dict[str, Any]]:
    """
    Parse popular times HTML section
    """
    if not html:
        return None

    soup = BeautifulSoup(html, "html.parser")

    container = soup.select_one(".C7xf8b")
    if not container:
        return None

    day_nodes = container.find_all("div", recursive=False)

    days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
    result = {}

    for idx, node in enumerate(day_nodes[:7]):
        day_key = days[idx]

        # Check if closed (Japanese: "営業していません" or similar)
        closed_text = node.select_one(".c3RoDe")
        if closed_text:
            result[day_key] = {
                "closed": True,
                "hours": {}
            }
            continue

        hours = {}

        # Extract hourly popularity bars
        bars = node.select("[role='img']")

        for bar in bars:
            label = bar.get("aria-label", "")

            # Japanese format: "18時の混雑度は 49% です。"
            # Try to extract hour and percentage
            m = re.search(r"(\d+)時.*?(\d+)%", label)

            if not m:
                # Try English format: "6 PM 49% busy"
                m = re.search(r"(AM|PM)\s*(\d+).*?(\d+)%", label, re.IGNORECASE)
                if m:
                    period = m.group(1).upper()
                    hour = int(m.group(2))
                    percent = int(m.group(3))

                    if period == "PM" and hour != 12:
                        hour += 12
                    if period == "AM" and hour == 12:
                        hour = 0

                    hours[str(hour)] = percent
                continue

            hour = int(m.group(1))
            percent = int(m.group(2))

            hours[str(hour)] = percent

        result[day_key] = {
            "closed": False,
            "hours": hours
        }

    return result


def clean_google_data(raw_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Clean and parse raw Google Maps crawl data
    """
    popular_times = parse_popular_times(raw_data.get("popular_times"))

    cleaned_reviews = []
    for html in raw_data.get("reviews", []):
        parsed = parse_review(html)
        cleaned_reviews.append(parsed)

    result = {
        "query": raw_data.get("query"),
        "url": raw_data.get("url"),
        "popular_times": popular_times,
        "reviews": cleaned_reviews,
        "review_count": len(cleaned_reviews)
    }

    return result


def save_cleaned_data(data: Dict[str, Any], output_file: str):
    """
    Save cleaned data to JSON file
    """
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
