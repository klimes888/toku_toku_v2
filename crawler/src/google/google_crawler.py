"""
Google Maps crawler built on Playwright async API.
"""
import asyncio
import re
import time
from pathlib import Path
from typing import Any, Optional, Tuple

from playwright.async_api import (
    async_playwright,
    BrowserContext,
    ElementHandle,
    Page,
    TimeoutError as PlaywrightTimeout,
)


class GoogleMapsCrawler:
    def __init__(
        self,
        headless: bool = False,
        timeout_seconds: int = 30,
        review_scroll_attempts: int = 15,
        review_min_growth_attempts: int = 2,
        review_stop_when_stalled: bool = True,
        image_max_count: int = 0,
        profile_dir: Optional[str] = None,
        slow_mo_ms: int = 0,
        logger=None,
    ):
        self.headless = headless
        self.timeout_ms = timeout_seconds * 1000
        self.review_scroll_attempts = review_scroll_attempts
        self.review_min_growth_attempts = max(1, review_min_growth_attempts)
        self.review_stop_when_stalled = review_stop_when_stalled
        self.image_max_count = max(0, image_max_count)
        self.profile_dir = Path(profile_dir).expanduser() if profile_dir else None
        self.slow_mo_ms = max(0, slow_mo_ms)
        self.logger = logger
        self.playwright = None
        self.context: Optional[BrowserContext] = None

    async def __aenter__(self):
        self.playwright = await async_playwright().start()
        profile_dir = self.profile_dir or Path.cwd() / ".playwright-google-profile"
        profile_dir.mkdir(parents=True, exist_ok=True)

        self.context = await self.playwright.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            headless=self.headless,
            slow_mo=self.slow_mo_ms,
            locale="ja-JP",
            args=[
                "--lang=ja-JP",
                "--disable-blink-features=AutomationControlled",
            ],
        )

        for existing_page in list(self.context.pages):
            try:
                await existing_page.close()
            except Exception:
                continue

        if self.logger:
            self.logger.debug(f"  Using persistent profile: {profile_dir}")
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.context:
            await self.context.close()
        if self.playwright:
            await self.playwright.stop()

    async def create_page(self) -> Page:
        if not self.context:
            raise RuntimeError("Browser context is not initialized")

        page = await self.context.new_page()
        await page.set_viewport_size({"width": 1440, "height": 1800})
        await page.set_extra_http_headers({"Accept-Language": "ja-JP,ja;q=0.9,en;q=0.8"})
        page.set_default_timeout(self.timeout_ms)
        return page

    async def close_page(self, page: Optional[Page]) -> None:
        if page is None:
            return
        try:
            if not page.is_closed():
                await page.close()
        except Exception:
            pass

    async def navigate_to_url(self, page: Page, url: str) -> Optional[str]:
        started = time.perf_counter()
        try:
            if self.logger:
                self.logger.debug(f"  Navigating to: {url}")

            await page.goto(url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            last_url = None
            stable_count = 0
            required_stable_count = 2

            for i in range(30):
                current_url = page.url

                if current_url != last_url:
                    if self.logger:
                        self.logger.debug(f"  URL changed [{i}s]: {current_url}")
                    last_url = current_url
                    stable_count = 0

                    if "/place/" in current_url:
                        if self.logger:
                            self.logger.debug(f"  ✓ Redirected to place URL after {i}s")
                            self.logger.log_place_url(current_url)
                        return current_url
                else:
                    stable_count += 1

                if stable_count >= required_stable_count:
                    if self.logger:
                        self.logger.debug(f"  URL stable at: {current_url}")

                    place_links = await page.query_selector_all('a[href*="/place/"]')
                    if place_links:
                        if self.logger:
                            self.logger.debug(f"  ✓ Found {len(place_links)} place links")

                        href = await place_links[0].get_attribute("href")
                        if href:
                            resolved = href if href.startswith("http") else f"https://www.google.com{href}"
                            if self.logger:
                                self.logger.log_place_url(resolved)
                            return resolved
                    elif self.logger and i % 5 == 0:
                        self.logger.debug(f"  Waiting for place links... ({i}s)")

                await asyncio.sleep(1)

            if self.logger:
                self.logger.debug("  ✗ Timeout after 30s")
                self.logger.debug(f"  Final URL: {page.url}")
            return None
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error navigating to URL {url}: {e}")
            return None
        finally:
            if self.logger:
                self.logger.log_timing("navigate_to_url", time.perf_counter() - started)

    async def search_place(self, page: Page, query: str) -> Optional[str]:
        started = time.perf_counter()
        search_url = f"https://www.google.com/maps/search/{query}"

        if self.logger:
            self.logger.log_search_url(query, search_url)

        try:
            await page.goto(search_url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            last_url = None
            stable_count = 0
            required_stable_count = 2

            for i in range(20):
                current_url = page.url

                if current_url != last_url:
                    if self.logger:
                        self.logger.debug(f"  URL changed [{i}s]: {current_url}")
                    last_url = current_url
                    stable_count = 0

                    if "/place/" in current_url:
                        if self.logger:
                            self.logger.debug(f"  ✓ Redirected to place URL after {i}s")
                            self.logger.log_place_url(current_url)
                        return current_url
                else:
                    stable_count += 1

                if stable_count >= required_stable_count:
                    if self.logger:
                        self.logger.debug("  URL stable, checking for place links...")

                    place_links = await page.query_selector_all('a[href*="/place/"]')
                    if place_links:
                        href = await place_links[0].get_attribute("href")
                        if href:
                            resolved = href if href.startswith("http") else f"https://www.google.com{href}"
                            if self.logger:
                                self.logger.log_place_url(resolved)
                            return resolved

                await asyncio.sleep(1)

            if self.logger:
                self.logger.debug(f"  ✗ No place found for query: {query} (timeout after 20s)")
            return None
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error searching for place {query}: {e}")
            return None
        finally:
            if self.logger:
                self.logger.log_timing("search_place", time.perf_counter() - started)

    async def crawl_place(
        self,
        page: Page,
        place_url: str,
        review_count: int = 10,
        already_on_page: bool = False,
    ) -> dict[str, Any]:
        result: dict[str, Any] = {
            "is_closed": False,
            "closure_notice": None,
            "url": place_url,
            "query": None,
            "review_count": 0,
            "place_rating": None,
            "place_review_total_count": None,
            "popular_times": None,
            "reviews": [],
            "image_panel_url": None,
            "image_urls": [],
        }

        started = time.perf_counter()
        try:
            if not already_on_page:
                if self.logger:
                    self.logger.debug("  Navigating to place URL for data extraction...")
                await page.goto(place_url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            if self.logger:
                self.logger.debug("  Waiting for page to fully load...")
            await asyncio.sleep(3)

            image_started = time.perf_counter()
            popular_started = time.perf_counter()
            closure_started = time.perf_counter()
            reviews_started = time.perf_counter()

            image_task = asyncio.create_task(
                self._extract_image_panel_and_urls(place_url=place_url, max_images=self.image_max_count)
            )
            closure_task = asyncio.create_task(self._extract_closure_notice(page))
            popular_task = asyncio.create_task(self._extract_popular_times(page))
            reviews_task = asyncio.create_task(self._extract_reviews(page, review_count))
            rating_task = asyncio.create_task(self._extract_place_rating_summary(page))

            image_result, closure_notice, popular_times_html, reviews_html, rating_summary = await asyncio.gather(
                image_task,
                closure_task,
                popular_task,
                reviews_task,
                rating_task,
            )

            image_panel_url, image_urls = image_result
            if self.logger:
                self.logger.log_timing("extract_images", time.perf_counter() - image_started)
                self.logger.log_timing("extract_closure_notice", time.perf_counter() - closure_started)
                self.logger.log_timing("extract_popular_times", time.perf_counter() - popular_started)
                self.logger.log_timing("extract_reviews", time.perf_counter() - reviews_started)

            result["image_panel_url"] = image_panel_url
            result["image_urls"] = image_urls
            result["closure_notice"] = closure_notice
            result["is_closed"] = bool(closure_notice)
            result["popular_times"] = popular_times_html
            result["reviews"] = reviews_html
            result["review_count"] = len(reviews_html)
            result["place_rating"] = rating_summary[0]
            result["place_review_total_count"] = rating_summary[1]

            if self.logger:
                self.logger.debug(
                    f"  Image panel URL: {image_panel_url or 'missing'} | image_urls={len(image_urls)}"
                )
                self.logger.debug(
                    "  Closure notice: "
                    f"{'found' if closure_notice else 'missing'}"
                    + (
                        f" | text={closure_notice.get('text')}"
                        if isinstance(closure_notice, dict) and closure_notice.get("text")
                        else ""
                    )
                )
                self.logger.debug(
                    f"  Popular times raw DOM: {'found' if popular_times_html else 'missing'}"
                )
                self.logger.debug(f"  Reviews raw DOM fragments: {len(reviews_html)}")
                self.logger.debug(
                    "  Place rating summary: "
                    f"rating={result['place_rating']}, total_reviews={result['place_review_total_count']}"
                )
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error crawling place {place_url}: {e}")
            raise
        finally:
            if self.logger:
                self.logger.log_timing("crawl_place_internal", time.perf_counter() - started)

        return result

    async def _extract_closure_notice(self, page: Page) -> Optional[dict[str, Any]]:
        """
        Detect whether the place is marked as closed on the Google Maps page.
        The UI can vary, so this scans for a button-like notice containing the
        "閉業" text and returns a compact summary.
        """
        try:
            payload = await page.evaluate(
                """() => {
                    const clean = (value) => typeof value === 'string' ? value.replace(/\\s+/g, ' ').trim() : ''
                    const hasClosureText = (text) => {
                      if (!text) return false
                      return text.includes('閉業')
                    }

                    const candidates = Array.from(
                      document.querySelectorAll('button, [role="button"], div, span')
                    )

                    for (const el of candidates) {
                      const text = clean(el.textContent)
                      const aria = clean(el.getAttribute('aria-label'))
                      if (!hasClosureText(text) && !hasClosureText(aria)) continue

                      const host = el.closest('button, [role="button"], [aria-expanded]') || el
                      return {
                        is_closed: true,
                        text: text || aria || '閉業',
                        aria_label: aria || null,
                        role: clean(host.getAttribute('role')) || null,
                        tag: host.tagName ? host.tagName.toLowerCase() : null,
                      }
                    }

                    return null
                }"""
            )
        except Exception:
            return None

        if not isinstance(payload, dict) or not payload.get("is_closed"):
            return None

        text = payload.get("text")
        aria_label = payload.get("aria_label")
        role = payload.get("role")
        tag = payload.get("tag")

        return {
            "is_closed": True,
            "text": text if isinstance(text, str) and text else "閉業",
            "aria_label": aria_label if isinstance(aria_label, str) else None,
            "role": role if isinstance(role, str) else None,
            "tag": tag if isinstance(tag, str) else None,
        }

    async def _extract_place_rating_summary(self, page: Page) -> Tuple[Optional[float], Optional[int]]:
        """
        Extract Google Maps place rating (e.g. 4.4) and total review count (e.g. 344).
        This is separate from `review_count`, which is the number of crawled review cards.
        """
        # The DOM varies a lot. Prefer a robust aria-label based scan over brittle class selectors.
        try:
            for _ in range(6):
                payload = await page.evaluate(
                    """() => {
                        const asText = (v) => (typeof v === 'string' ? v.trim() : '')
                        const pickDigits = (text) => {
                          const m = asText(text).match(/(\\d[\\d,]*)/)
                          return m ? m[1].replace(/,/g, '') : null
                        }
                        const pickRating = (text) => {
                          const m = asText(text).match(/(\\d+(?:\\.\\d+)?)/)
                          return m ? m[1] : null
                        }

                        const reviewWords = ['クチコミ', '口コミ', 'review', 'reviews', 'Reviews']
                        const starWords = ['つ星', 'stars', 'star']

                        const labeled = Array.from(document.querySelectorAll('[aria-label]'))
                          .map((el) => ({ el, label: asText(el.getAttribute('aria-label')) }))
                          .filter((x) => x.label.length > 0)

                        const isReviewCountLabel = (label) =>
                          reviewWords.some((w) => label.includes(w)) && /\\d/.test(label)
                        const isStarLabel = (label) =>
                          starWords.some((w) => label.includes(w)) && /\\d/.test(label)

                        // Find a review-count node first, then look around it for the rating.
                        for (const item of labeled) {
                          if (!isReviewCountLabel(item.label)) continue
                          const countText = pickDigits(item.label) || pickDigits(item.el.textContent)
                          if (!countText) continue

                          let container = item.el
                          for (let depth = 0; depth < 5 && container; depth++) {
                            const localStar = Array.from(container.querySelectorAll('[aria-label]'))
                              .map((el) => asText(el.getAttribute('aria-label')))
                              .find((label) => isStarLabel(label))
                            const ratingText =
                              (localStar ? pickRating(localStar) : null) ||
                              pickRating(container.querySelector('span[aria-hidden="true"]')?.textContent) ||
                              null
                            if (ratingText) {
                              return { rating: ratingText, count: countText }
                            }
                            container = container.parentElement
                          }
                        }

                        // Fallback: first star label with a decimal + first review count label.
                        const star = labeled.map((x) => x.label).find((label) => isStarLabel(label) && label.includes('.'))
                        const review = labeled.map((x) => x.label).find((label) => isReviewCountLabel(label))
                        return {
                          rating: star ? pickRating(star) : null,
                          count: review ? pickDigits(review) : null,
                        }
                    }"""
                )

                rating_raw = payload.get("rating") if isinstance(payload, dict) else None
                count_raw = payload.get("count") if isinstance(payload, dict) else None

                rating_value: Optional[float] = None
                if rating_raw is not None:
                    try:
                        rating_value = float(str(rating_raw))
                    except (TypeError, ValueError):
                        rating_value = None

                count_value: Optional[int] = None
                if count_raw is not None:
                    try:
                        count_value = int(re.sub(r"[^\d]", "", str(count_raw)))
                    except (TypeError, ValueError):
                        count_value = None

                if rating_value is not None or count_value is not None:
                    return rating_value, count_value

                await asyncio.sleep(1)

            return None, None
        except Exception:
            return None, None

    async def _extract_image_panel_and_urls(
        self,
        place_url: str,
        max_images: int = 0,
    ) -> Tuple[Optional[str], list[str]]:
        if not self.context:
            return None, []

        image_page = await self.create_page()
        try:
            await image_page.goto(place_url, timeout=self.timeout_ms, wait_until="domcontentloaded")
            await asyncio.sleep(1)

            image_button = await self._find_image_button(image_page)
            if not image_button:
                if self.logger:
                    self.logger.debug("  Image panel button not found")
                return None, []

            before_url = image_page.url
            await image_button.click(timeout=3000)
            await asyncio.sleep(1)

            image_panel_url = await self._wait_for_url_change(image_page, before_url)
            if self.logger:
                self.logger.debug(f"  Image panel navigated URL: {image_panel_url or image_page.url}")

            image_urls: list[str] = []
            seen: set[str] = set()
            scroll_attempts = max(3, self.review_scroll_attempts)

            for attempt in range(scroll_attempts):
                current_urls = await self._collect_gallery_image_urls(image_page)
                for url in current_urls:
                    if url in seen:
                        continue
                    seen.add(url)
                    image_urls.append(url)
                    if max_images > 0 and len(image_urls) >= max_images:
                        break

                if self.logger and attempt % 2 == 0:
                    self.logger.debug(
                        f"  Image gallery scroll {attempt+1}/{scroll_attempts}: collected={len(image_urls)}"
                    )

                if max_images > 0 and len(image_urls) >= max_images:
                    break

                moved = await self._scroll_image_gallery(image_page)
                if not moved:
                    break
                await asyncio.sleep(0.5)

            if max_images > 0:
                image_urls = image_urls[:max_images]

            return image_panel_url or image_page.url, image_urls
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting image panel/images: {e}")
            return None, []
        finally:
            await self.close_page(image_page)

    async def _find_image_button(self, page: Page) -> Optional[ElementHandle]:
        selectors = [
            'button[aria-label^="写真:"]',
            'button[aria-label*=" 写真:"]',
            'button[jsaction*="heroHeaderImage"]',
            "button.aoRNLd.kn2E5e.NMjTrf.lvtCsd",
        ]

        for selector in selectors:
            button = await page.query_selector(selector)
            if button:
                if self.logger:
                    self.logger.debug(f"  Found image panel button with selector: {selector}")
                return button
        return None

    async def _wait_for_url_change(self, page: Page, before_url: str) -> Optional[str]:
        for _ in range(15):
            current_url = page.url
            if current_url != before_url:
                return current_url
            await asyncio.sleep(0.5)
        return None

    async def _collect_gallery_image_urls(self, page: Page) -> list[str]:
        try:
            urls = await page.evaluate(
                """() => {
                    const found = []
                    const seen = new Set()
                    const pushUrl = (value) => {
                        if (!value || typeof value !== 'string') return
                        const cleaned = value.trim()
                        if (!cleaned.includes('lh3.googleusercontent.com')) return
                        if (seen.has(cleaned)) return
                        seen.add(cleaned)
                        found.push(cleaned)
                    }
                    const styleUrl = (value) => {
                        if (!value || typeof value !== 'string') return null
                        const match = value.match(/url\\(["']?(https:\\/\\/[^"')]+)["']?\\)/)
                        return match ? match[1] : null
                    }
                    document.querySelectorAll('[style*="lh3.googleusercontent.com"]').forEach((node) => {
                        pushUrl(styleUrl(node.getAttribute('style')))
                    })
                    document.querySelectorAll('img[src*="lh3.googleusercontent.com"]').forEach((node) => {
                        pushUrl(node.getAttribute('src'))
                    })
                    return found
                }"""
            )
        except Exception:
            return []

        normalized: list[str] = []
        seen: set[str] = set()
        for url in urls or []:
            normalized_url = self._normalize_google_image_url(url)
            if not normalized_url or normalized_url in seen:
                continue
            seen.add(normalized_url)
            normalized.append(normalized_url)
        return normalized

    def _normalize_google_image_url(self, url: str) -> Optional[str]:
        cleaned = (url or "").strip()
        if not cleaned:
            return None
        return re.sub(r"=.+$", "", cleaned)

    async def _scroll_image_gallery(self, page: Page) -> bool:
        selectors = [
            "div.m6QErb.XiKgde",
            'div.m6QErb[style*="height"]',
            'div[role="main"] div.m6QErb',
        ]

        for selector in selectors:
            panel = await page.query_selector(selector)
            if not panel:
                continue
            try:
                before = await panel.evaluate(
                    """el => ({
                        top: Math.floor(el.scrollTop || 0),
                        height: Math.floor(el.scrollHeight || 0),
                        client: Math.floor(el.clientHeight || 0)
                    })"""
                )
                await panel.evaluate(
                    """el => {
                        const step = Math.max(800, Math.floor(el.clientHeight * 0.9))
                        el.scrollBy(0, step)
                    }"""
                )
                after = await panel.evaluate(
                    """el => ({
                        top: Math.floor(el.scrollTop || 0),
                        height: Math.floor(el.scrollHeight || 0),
                        client: Math.floor(el.clientHeight || 0)
                    })"""
                )
                return after["top"] > before["top"] or after["height"] > before["height"]
            except Exception:
                continue

        try:
            await page.mouse.wheel(0, 1200)
            return True
        except Exception:
            return False

    async def _extract_popular_times(self, page: Page) -> Optional[str]:
        selectors = [
            ".UmE4Qe",
            '[aria-label*="人気のある時間帯"]',
            '[aria-label*="Popular times"]',
            'div[jsaction*="popular"]',
        ]

        try:
            for selector in selectors:
                try:
                    await page.wait_for_selector(selector, timeout=3000)
                    element = await page.query_selector(selector)
                    if not element:
                        continue

                    html = await element.evaluate(
                        """el => {
                            const container = el.closest('.C7xf8b') || el.querySelector('.C7xf8b') || el
                            return container.outerHTML
                        }"""
                    )

                    if self.logger:
                        self.logger.debug(f"  Found popular times with selector: {selector}")
                        self.logger.debug(f"  Popular times HTML length: {len(html) if html else 0}")

                    return html
                except PlaywrightTimeout:
                    continue

            if self.logger:
                self.logger.debug("  Popular times section not found with any selector")
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting popular times: {e}")
        return None

    async def _extract_reviews(self, page: Page, max_reviews: int = 10) -> list[str]:
        reviews: list[str] = []
        seen_reviews: set[str] = set()

        try:
            await self._click_reviews_tab(page)
            await asyncio.sleep(1.5)
            await self._sort_reviews_by_latest(page)
            await asyncio.sleep(1)
            await self._scroll_reviews_panel(page, max_reviews)
            await self._expand_review_text_buttons(page)

            selectors = [
                ".jftiEf",
                "div[data-review-id]",
                '[jsaction*="review"]',
            ]

            for selector in selectors:
                review_elements = await page.query_selector_all(selector)
                if self.logger:
                    self.logger.debug(f"  Review selector {selector}: {len(review_elements)} candidates")

                if not review_elements:
                    continue

                for idx, element in enumerate(review_elements[:max_reviews]):
                    if not await self._looks_like_review_card(element):
                        if self.logger:
                            self.logger.debug(
                                f"  Review candidate skipped [{selector} #{idx+1}]: missing parser markers"
                            )
                        continue

                    html = await self._get_outer_html(element)
                    if not html or html in seen_reviews:
                        continue

                    seen_reviews.add(html)
                    reviews.append(html)
                    if self.logger:
                        self.logger.debug(
                            f"  Review DOM kept [{selector} #{idx+1}]: html_length={len(html)} total={len(reviews)}"
                        )

                    if len(reviews) >= max_reviews:
                        break

                if len(reviews) >= max_reviews:
                    break

            if not reviews and self.logger:
                self.logger.debug("  No reviews found with any selector")
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting reviews: {e}")

        return reviews

    async def _get_outer_html(self, element: ElementHandle) -> Optional[str]:
        try:
            return await element.evaluate("el => el.outerHTML")
        except Exception:
            return None

    async def _looks_like_review_card(self, element: ElementHandle) -> bool:
        markers = [".d4r55", ".kvMYJc", ".MyEned", ".rsqaWe", ".RfnDt"]
        matched = 0
        for selector in markers:
            if await element.query_selector(selector):
                matched += 1
        if self.logger:
            self.logger.debug(f"  Review marker match count: {matched}/5")
        return matched >= 2

    async def _click_reviews_tab(self, page: Page) -> None:
        selectors = [
            'button[role="tab"][aria-label*=" のクチコミ"]',
            'button[role="tab"][aria-label$="のクチコミ"]',
            'button[role="tab"][aria-label*=" の口コミ"]',
            'button[role="tab"][aria-label$="の口コミ"]',
            'button[role="tab"][data-tab-index="2"][aria-label*="クチコミ"]',
            'button[role="tab"][data-tab-index="2"][aria-label*="口コミ"]',
            'button[role="tab"][data-tab-index="2"]',
        ]

        try:
            for selector in selectors:
                review_tab = await page.query_selector(selector)
                if review_tab:
                    if self.logger:
                        self.logger.debug(f"  Found review tab with selector: {selector}")
                    await review_tab.click()
                    await asyncio.sleep(1)
                    return

            buttons = await page.query_selector_all('button[role="tab"]')
            for button in buttons:
                try:
                    text = await button.inner_text()
                    aria = await button.get_attribute("aria-label") or ""
                    if (
                        ("クチコミ" in text or "口コミ" in text or "Reviews" in text)
                        and ("クチコミ" in aria or "口コミ" in aria or "Reviews" in aria)
                    ):
                        if self.logger:
                            self.logger.debug(f"  Found review tab with text/aria: text={text} aria={aria}")
                        await button.click()
                        await asyncio.sleep(1)
                        return
                except Exception:
                    continue

            tabs = await page.query_selector_all('[role="tab"]')
            for tab in tabs:
                try:
                    text = await tab.inner_text()
                    aria = await tab.get_attribute("aria-label") or ""
                    if (
                        ("クチコミ" in text or "口コミ" in text or "Reviews" in text)
                        and ("クチコミ" in aria or "口コミ" in aria or "Reviews" in aria)
                    ):
                        if self.logger:
                            self.logger.debug(
                                f"  Found review tab in generic role=tab: text={text} aria={aria}"
                            )
                        await tab.click()
                        await asyncio.sleep(1)
                        return
                except Exception:
                    continue

            if self.logger:
                self.logger.debug("  No review tab found after trying all strategies")
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Could not click reviews tab: {e}")

    async def _sort_reviews_by_latest(self, page: Page) -> None:
        selectors = [
            'div.TrU0dc.yEaq6c.kdfrQc.WY7ZIb > button.S9kvJb[aria-label="クチコミの並べ替え"][data-value="並べ替え"]',
            'button.S9kvJb[aria-label="クチコミの並べ替え"][data-value="並べ替え"]',
            'button.S9kvJb[jsaction*="pane.wfvdle57"][aria-label="クチコミの並べ替え"]',
        ]

        try:
            sort_button = None
            used_selector = None
            for selector in selectors:
                sort_button = await page.query_selector(selector)
                if sort_button:
                    used_selector = selector
                    break

            if not sort_button:
                if self.logger:
                    self.logger.debug("  Review sort button not found")
                return

            if self.logger:
                self.logger.debug(f"  Review sort button found with selector: {used_selector}")

            await sort_button.click(timeout=2000)
            await asyncio.sleep(1)

            dropdown_items = await page.query_selector_all("div.fxNQSd")
            if self.logger:
                self.logger.debug(f"  Review sort dropdown items: {len(dropdown_items)}")

            for idx, item in enumerate(dropdown_items):
                try:
                    text = (await item.inner_text() or "").strip()
                    if self.logger:
                        self.logger.debug(f"  Review sort option [{idx+1}]: {text}")

                    if any(keyword in text for keyword in ("最新", "Newest", "Most recent", "新しい順")):
                        await item.click(timeout=2000)
                        if self.logger:
                            self.logger.debug(f"  Review sort changed to latest with option: {text}")
                        return
                except Exception:
                    continue

            if self.logger:
                self.logger.debug("  Latest review sort option not found")
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Could not sort reviews by latest: {e}")

    async def _scroll_reviews_panel(self, page: Page, target_reviews: int = 10) -> None:
        try:
            scrollable = await self._find_reviews_scrollable(page)
            if not scrollable:
                if self.logger:
                    self.logger.debug("  No scrollable container found")
                return

            initial_count = await self._count_reviews(page)
            initial_metrics = await self._get_scroll_metrics(scrollable)

            if self.logger:
                self.logger.debug(
                    f"  Initial review state: reviews={initial_count}, "
                    f"scrollHeight={initial_metrics['height']}, "
                    f"clientHeight={initial_metrics['client']}, "
                    f"scrollTop={initial_metrics['top']}"
                )

            if initial_count >= target_reviews:
                return

            if initial_metrics["height"] <= initial_metrics["client"]:
                if self.logger:
                    self.logger.debug("  Reviews panel is not scrollable; stopping review scroll")
                return

            last_count = initial_count
            stalled_attempts = 0

            for attempt in range(max(0, self.review_scroll_attempts)):
                metrics_before = await self._get_scroll_metrics(scrollable)
                await self._scroll_reviews_step(page, scrollable)
                await asyncio.sleep(1)
                if attempt == 0 or attempt % 2 == 1:
                    await self._expand_review_text_buttons(page)
                metrics_after = await self._get_scroll_metrics(scrollable)
                current_count = await self._count_reviews(page)

                if self.logger and attempt % 3 == 0:
                    self.logger.debug(
                        f"  Scroll attempt {attempt+1}/{self.review_scroll_attempts}: "
                        f"{current_count} reviews, "
                        f"scrollTop {metrics_before['top']} -> {metrics_after['top']}, "
                        f"scrollHeight={metrics_after['height']}, "
                        f"clientHeight={metrics_after['client']}"
                    )

                if current_count >= target_reviews:
                    break

                scroll_moved = metrics_after["top"] > metrics_before["top"]
                height_grew = metrics_after["height"] > metrics_before["height"]
                review_grew = current_count > last_count

                if self.review_stop_when_stalled and not scroll_moved and not height_grew:
                    if self.logger:
                        self.logger.debug(
                            "  Review panel did not move or grow after scroll attempt; stopping early"
                        )
                    break

                if not review_grew and not height_grew:
                    stalled_attempts += 1
                    reached_bottom = metrics_after["top"] >= max(
                        0, metrics_after["height"] - metrics_after["client"] - 8
                    )
                    if self.logger:
                        self.logger.debug(
                            f"  No new reviews after scrolling "
                            f"(stalled_attempts={stalled_attempts}, reached_bottom={reached_bottom})"
                        )
                    if self.review_stop_when_stalled and (
                        reached_bottom or stalled_attempts >= self.review_min_growth_attempts
                    ):
                        break
                else:
                    stalled_attempts = 0

                last_count = current_count
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error scrolling reviews: {e}")

    async def _find_reviews_scrollable(self, page: Page) -> Optional[ElementHandle]:
        selectors = [
            'div[role="feed"]',
            ".m6QErb.DxyBCb.kA9KIf.dS8AEf",
            '.m6QErb[aria-label*="クチコミ"]',
            '.m6QErb[aria-label*="レビュー"]',
            '.m6QErb[aria-label*="reviews"]',
            '.m6QErb[tabindex="0"]',
            ".m6QErb",
        ]

        for selector in selectors:
            elements = await page.query_selector_all(selector)
            for idx, element in enumerate(elements):
                metrics = await self._get_scroll_metrics(element)
                has_reviews = (
                    await element.query_selector(".jftiEf")
                    or await element.query_selector("div[data-review-id]")
                    or await element.query_selector('[jsaction*="review"]')
                )
                if self.logger:
                    self.logger.debug(
                        f"  Scrollable candidate {selector} #{idx+1}: "
                        f"scrollHeight={metrics['height']}, "
                        f"clientHeight={metrics['client']}, "
                        f"scrollTop={metrics['top']}, "
                        f"has_reviews={bool(has_reviews)}"
                    )

                if metrics["height"] > metrics["client"] and has_reviews:
                    if self.logger:
                        self.logger.debug(f"  Found reviews scrollable container: {selector}")
                    return element
        return None

    async def _count_reviews(self, page: Page) -> int:
        counts = [
            len(await page.query_selector_all(".jftiEf")),
            len(await page.query_selector_all("div[data-review-id]")),
            len(await page.query_selector_all('[jsaction*="review"]')),
        ]
        return max(counts)

    async def _get_scroll_metrics(self, element: ElementHandle) -> dict[str, int]:
        try:
            return await element.evaluate(
                """el => ({
                    top: Math.floor(el.scrollTop || 0),
                    height: Math.floor(el.scrollHeight || 0),
                    client: Math.floor(el.clientHeight || 0)
                })"""
            )
        except Exception:
            return {"top": 0, "height": 0, "client": 0}

    async def _scroll_reviews_step(self, page: Page, scrollable: ElementHandle) -> None:
        try:
            box = await scrollable.bounding_box()
            if box:
                await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                await page.mouse.wheel(0, box["height"] * 0.9)
        except Exception:
            pass

        try:
            await scrollable.evaluate(
                """el => {
                    const step = Math.max(400, Math.floor(el.clientHeight * 0.9))
                    el.scrollBy(0, step)
                }"""
            )
        except Exception:
            pass

    async def _expand_review_text_buttons(self, page: Page) -> None:
        selectors = [
            "button.w8nwRe",
            ".w8nwRe button",
            "button[jsaction*='expand']",
        ]

        clicked = 0
        for selector in selectors:
            try:
                buttons = await page.query_selector_all(selector)
            except Exception:
                continue

            for button in buttons:
                try:
                    if not await button.is_visible():
                        continue

                    text = ((await button.inner_text()) or "").strip().lower()
                    aria = ((await button.get_attribute("aria-label")) or "").strip().lower()
                    if text and text not in {"more", "もっと見る", "全文を表示", "read more"} and (
                        not aria or aria not in {"more", "もっと見る", "全文を表示", "read more"}
                    ):
                        if selector != "button.w8nwRe":
                            continue

                    await button.scroll_into_view_if_needed(timeout=1000)
                    await button.click(timeout=1000)
                    clicked += 1
                    await asyncio.sleep(0.05)
                except Exception:
                    continue

            if clicked > 0 and self.logger:
                self.logger.debug(f"  Expanded review text buttons with selector {selector}: {clicked}")


async def crawl_google_maps(
    query: str,
    review_count: int = 10,
    headless: bool = False,
    timeout_seconds: int = 30,
) -> Optional[dict[str, Any]]:
    async with GoogleMapsCrawler(headless=headless, timeout_seconds=timeout_seconds) as crawler:
        page = await crawler.create_page()
        try:
            place_url = await crawler.search_place(page, query)
            if not place_url:
                return None

            result = await crawler.crawl_place(page, place_url, review_count=review_count, already_on_page=True)
            result["query"] = query
            return result
        finally:
            await crawler.close_page(page)
