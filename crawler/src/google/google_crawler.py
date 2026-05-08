"""
Google Maps crawler using Playwright with a visible browser by default.
"""
import re
import time
from pathlib import Path
from typing import Optional, Dict, Any
from playwright.sync_api import (
    sync_playwright,
    Page,
    BrowserContext,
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
        logger=None,
    ):
        self.headless = headless
        self.timeout_ms = timeout_seconds * 1000
        self.review_scroll_attempts = review_scroll_attempts
        self.review_min_growth_attempts = max(1, review_min_growth_attempts)
        self.review_stop_when_stalled = review_stop_when_stalled
        self.image_max_count = max(0, image_max_count)
        self.profile_dir = Path(profile_dir).expanduser() if profile_dir else None
        self.playwright = None
        self.context: Optional[BrowserContext] = None
        self.page: Optional[Page] = None
        self.logger = logger

    def __enter__(self):
        self.playwright = sync_playwright().start()
        profile_dir = self.profile_dir or Path.cwd() / ".playwright-google-profile"
        profile_dir.mkdir(parents=True, exist_ok=True)

        self.context = self.playwright.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            headless=self.headless,
            slow_mo=200 if not self.headless else 0,
            locale="ja-JP",
            args=[
                "--lang=ja-JP",
                "--disable-blink-features=AutomationControlled",
            ],
        )

        self.page = None
        self._prepare_page(reset_existing=True)
        if self.logger:
            self.logger.debug(f"  Using persistent profile: {profile_dir}")
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.context:
            self.context.close()
        if self.playwright:
            self.playwright.stop()

    def _prepare_page(self, reset_existing: bool = False):
        if not self.context:
            return None

        if reset_existing:
            for existing_page in list(self.context.pages):
                try:
                    existing_page.close()
                except Exception:
                    continue

        if self.page:
            try:
                if not self.page.is_closed():
                    return self.page
            except Exception:
                pass

        self.page = self.context.new_page()
        self.page.set_viewport_size({"width": 1440, "height": 1800})
        self.page.set_extra_http_headers({"Accept-Language": "ja-JP,ja;q=0.9,en;q=0.8"})
        self.page.set_default_timeout(self.timeout_ms)
        return self.page

    def navigate_to_url(self, url: str) -> Optional[str]:
        """
        Navigate to a Google Maps URL and return the final place URL
        Actively monitors URL changes instead of fixed waiting
        """
        started = time.perf_counter()
        try:
            if self.logger:
                self.logger.debug(f"  Navigating to: {url}")

            self._prepare_page()
            self.page.goto(url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            # Monitor URL changes and page state
            max_checks = 30  # Maximum 30 checks (30 seconds)
            check_interval = 1.0  # Check every 1 second

            last_url = None
            stable_count = 0
            required_stable_count = 2  # URL must be stable for 2 checks

            for i in range(max_checks):
                current_url = self.page.url

                # Check if URL changed
                if current_url != last_url:
                    if self.logger:
                        self.logger.debug(f"  URL changed [{i}s]: {current_url}")
                    last_url = current_url
                    stable_count = 0

                    # If redirected to a place URL, we're done!
                    if "/place/" in current_url:
                        if self.logger:
                            self.logger.debug(f"  ✓ Redirected to place URL after {i}s")
                            self.logger.log_place_url(current_url)
                        return current_url
                else:
                    stable_count += 1

                # If URL is stable, check for place links
                if stable_count >= required_stable_count:
                    if self.logger:
                        self.logger.debug(f"  URL stable at: {current_url}")

                    # Check if we have place links
                    place_links = self.page.query_selector_all('a[href*="/place/"]')

                    if place_links and len(place_links) > 0:
                        if self.logger:
                            self.logger.debug(f"  ✓ Found {len(place_links)} place links")

                        first_result = place_links[0]
                        href = first_result.get_attribute("href")

                        if href:
                            if self.logger:
                                self.logger.debug(f"  First result href: {href}")

                            if href.startswith("http"):
                                if self.logger:
                                    self.logger.log_place_url(href)
                                return href
                            else:
                                full_url = f"https://www.google.com{href}"
                                if self.logger:
                                    self.logger.log_place_url(full_url)
                                return full_url
                    else:
                        if self.logger and i % 5 == 0:  # Log every 5 seconds
                            self.logger.debug(f"  Waiting for place links... ({i}s)")

                # Wait before next check
                time.sleep(check_interval)

            # Timeout - save debug info
            if self.logger:
                self.logger.debug(f"  ✗ Timeout after {max_checks}s")
                self.logger.debug(f"  Final URL: {self.page.url}")

                # Save screenshot and HTML for debugging
                try:
                    import os
                    debug_dir = "/tmp/google_crawler_debug"
                    os.makedirs(debug_dir, exist_ok=True)

                    timestamp = int(time.time())
                    screenshot_path = f"{debug_dir}/error_{timestamp}.png"
                    html_path = f"{debug_dir}/error_{timestamp}.html"

                    self.page.screenshot(path=screenshot_path)
                    with open(html_path, "w", encoding="utf-8") as f:
                        f.write(self.page.content())

                    self.logger.debug(f"  Saved debug files: {screenshot_path}, {html_path}")
                except Exception as debug_error:
                    self.logger.debug(f"  Could not save debug files: {debug_error}")

            return None

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error navigating to URL {url}: {e}")
                import traceback
                self.logger.debug(f"  Traceback: {traceback.format_exc()}")
            return None
        finally:
            if self.logger:
                self.logger.log_timing("navigate_to_url", time.perf_counter() - started)

    def search_place(self, query: str) -> Optional[str]:
        """
        Search for a place on Google Maps and return the place URL
        Actively monitors URL changes instead of fixed waiting
        """
        search_url = f"https://www.google.com/maps/search/{query}"
        started = time.perf_counter()

        if self.logger:
            self.logger.log_search_url(query, search_url)

        try:
            self._prepare_page()
            self.page.goto(search_url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            # Monitor URL changes and page state
            max_checks = 20  # Maximum 20 checks (20 seconds)
            check_interval = 1.0  # Check every 1 second

            last_url = None
            stable_count = 0
            required_stable_count = 2  # URL must be stable for 2 checks

            for i in range(max_checks):
                current_url = self.page.url

                # Check if URL changed
                if current_url != last_url:
                    if self.logger:
                        self.logger.debug(f"  URL changed [{i}s]: {current_url}")
                    last_url = current_url
                    stable_count = 0

                    # If redirected to a place URL, we're done!
                    if "/place/" in current_url:
                        if self.logger:
                            self.logger.debug(f"  ✓ Redirected to place URL after {i}s")
                            self.logger.log_place_url(current_url)
                        return current_url
                else:
                    stable_count += 1

                # If URL is stable, check for place links
                if stable_count >= required_stable_count:
                    if self.logger:
                        self.logger.debug(f"  URL stable, checking for place links...")

                    # Check if we have place links
                    place_links = self.page.query_selector_all('a[href*="/place/"]')

                    if place_links and len(place_links) > 0:
                        if self.logger:
                            self.logger.debug(f"  ✓ Found {len(place_links)} place links")

                        first_result = place_links[0]
                        href = first_result.get_attribute("href")

                        if href:
                            if href.startswith("http"):
                                if self.logger:
                                    self.logger.log_place_url(href)
                                return href
                            else:
                                full_url = f"https://www.google.com{href}"
                                if self.logger:
                                    self.logger.log_place_url(full_url)
                                return full_url

                # Wait before next check
                time.sleep(check_interval)

            # Timeout
            if self.logger:
                self.logger.debug(f"  ✗ No place found for query: {query} (timeout after {max_checks}s)")

            return None

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error searching for place {query}: {e}")
            return None
        finally:
            if self.logger:
                self.logger.log_timing("search_place", time.perf_counter() - started)

    def crawl_place(self, place_url: str, review_count: int = 10, already_on_page: bool = False) -> Dict[str, Any]:
        """
        Crawl a Google Maps place page and extract data

        Args:
            place_url: The Google Maps place URL
            review_count: Number of reviews to extract
            already_on_page: If True, skip navigation (already on the page)
        """
        result = {
            "url": place_url,
            "query": None,
            "review_count": 0,
            "popular_times": None,
            "reviews": [],
            "image_panel_url": None,
            "image_urls": [],
        }

        started = time.perf_counter()
        try:
            # Only navigate if not already on the page
            if not already_on_page:
                if self.logger:
                    self.logger.debug(f"  Navigating to place URL for data extraction...")
                self.page.goto(place_url, timeout=self.timeout_ms, wait_until="domcontentloaded")

            # Wait longer for dynamic content to load
            if self.logger:
                self.logger.debug(f"  Waiting for page to fully load...")
            time.sleep(5)  # Increased from 2 to 5 seconds

            if self.logger:
                self.logger.debug("  Extracting image panel URL and image URLs...")
            image_started = time.perf_counter()
            image_panel_url, image_urls = self._extract_image_panel_and_urls(
                place_url=place_url,
                max_images=self.image_max_count,
            )
            if self.logger:
                self.logger.log_timing("extract_images", time.perf_counter() - image_started)
            result["image_panel_url"] = image_panel_url
            result["image_urls"] = image_urls
            if self.logger:
                self.logger.debug(
                    f"  Image panel URL: {image_panel_url or 'missing'} | image_urls={len(image_urls)}"
                )

            # Extract popular times HTML if available
            if self.logger:
                self.logger.debug(f"  Extracting popular times...")
            popular_times_started = time.perf_counter()
            popular_times_html = self._extract_popular_times()
            if self.logger:
                self.logger.log_timing(
                    "extract_popular_times",
                    time.perf_counter() - popular_times_started,
                )
            result["popular_times"] = popular_times_html
            if self.logger:
                self.logger.debug(
                    f"  Popular times raw DOM: {'found' if popular_times_html else 'missing'}"
                )

            # Extract reviews
            if self.logger:
                self.logger.debug(f"  Extracting reviews...")
            reviews_started = time.perf_counter()
            reviews_html = self._extract_reviews(review_count)
            if self.logger:
                self.logger.log_timing("extract_reviews", time.perf_counter() - reviews_started)
            result["reviews"] = reviews_html
            result["review_count"] = len(reviews_html)
            if self.logger:
                self.logger.debug(
                    f"  Reviews raw DOM fragments: {len(reviews_html)}"
                )

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error crawling place {place_url}: {e}")
            raise
        finally:
            if self.logger:
                self.logger.log_timing("crawl_place_internal", time.perf_counter() - started)

        return result

    def _extract_image_panel_and_urls(
        self,
        place_url: str,
        max_images: int = 0,
    ) -> tuple[Optional[str], list[str]]:
        if not self.context:
            return None, []

        image_page = None
        try:
            image_page = self.context.new_page()
            image_page.set_viewport_size({"width": 1440, "height": 1800})
            image_page.set_extra_http_headers({"Accept-Language": "ja-JP,ja;q=0.9,en;q=0.8"})
            image_page.set_default_timeout(self.timeout_ms)
            image_page.goto(place_url, timeout=self.timeout_ms, wait_until="domcontentloaded")
            time.sleep(2)

            image_button = self._find_image_button(image_page)
            if not image_button:
                if self.logger:
                    self.logger.debug("  Image panel button not found")
                return None, []

            before_url = image_page.url
            image_button.click(timeout=3000)
            time.sleep(2)

            image_panel_url = self._wait_for_url_change(image_page, before_url)
            if self.logger:
                self.logger.debug(f"  Image panel navigated URL: {image_panel_url or image_page.url}")

            image_urls: list[str] = []
            seen = set()
            scroll_attempts = max(3, self.review_scroll_attempts)

            for attempt in range(scroll_attempts):
                current_urls = self._collect_gallery_image_urls(image_page)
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

                if not self._scroll_image_gallery(image_page):
                    break
                time.sleep(1)

            if max_images > 0:
                image_urls = image_urls[:max_images]

            return image_panel_url or image_page.url, image_urls
        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting image panel/images: {e}")
            return None, []
        finally:
            if image_page:
                try:
                    image_page.close()
                except Exception:
                    pass

    def _find_image_button(self, page: Page):
        selectors = [
            'button[aria-label^="写真:"]',
            'button[aria-label*=" 写真:"]',
            'button[jsaction*="heroHeaderImage"]',
            'button.aoRNLd.kn2E5e.NMjTrf.lvtCsd',
        ]

        for selector in selectors:
            button = page.query_selector(selector)
            if button:
                if self.logger:
                    self.logger.debug(f"  Found image panel button with selector: {selector}")
                return button

        return None

    def _wait_for_url_change(self, page: Page, before_url: str) -> Optional[str]:
        for _ in range(15):
            current_url = page.url
            if current_url != before_url:
                return current_url
            time.sleep(0.5)
        return None

    def _collect_gallery_image_urls(self, page: Page) -> list[str]:
        try:
            urls = page.evaluate(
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
        seen = set()
        for url in urls or []:
            normalized_url = self._normalize_google_image_url(url)
            if not normalized_url or normalized_url in seen:
                continue
            seen.add(normalized_url)
            normalized.append(normalized_url)
        return normalized

    def _normalize_google_image_url(self, url: str) -> Optional[str]:
        if not url:
            return None
        cleaned = url.strip()
        if not cleaned:
            return None
        return re.sub(r"=.+$", "", cleaned)

    def _scroll_image_gallery(self, page: Page) -> bool:
        selectors = [
            'div.m6QErb.XiKgde',
            'div.m6QErb[style*="height"]',
            'div[role="main"] div.m6QErb',
        ]

        for selector in selectors:
            panel = page.query_selector(selector)
            if not panel:
                continue
            try:
                before = panel.evaluate(
                    """el => ({
                        top: Math.floor(el.scrollTop || 0),
                        height: Math.floor(el.scrollHeight || 0),
                        client: Math.floor(el.clientHeight || 0)
                    })"""
                )
                panel.evaluate(
                    """el => {
                        const step = Math.max(800, Math.floor(el.clientHeight * 0.9))
                        el.scrollBy(0, step)
                    }"""
                )
                after = panel.evaluate(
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
            page.mouse.wheel(0, 1200)
            return True
        except Exception:
            return False

    def _extract_popular_times(self) -> Optional[str]:
        """
        Extract popular times section HTML
        """
        try:
            # Try multiple selectors for popular times section
            selectors = [
                '.UmE4Qe',  # Original selector
                '[aria-label*="人気のある時間帯"]',  # Japanese: Popular times
                '[aria-label*="Popular times"]',  # English
                'div[jsaction*="popular"]',  # Generic popular times div
            ]

            for selector in selectors:
                try:
                    self.page.wait_for_selector(selector, timeout=3000)
                    element = self.page.query_selector(selector)

                    if element:
                        html = element.evaluate(
                            """el => {
                                const container = el.closest('.C7xf8b') || el.querySelector('.C7xf8b') || el
                                return container.outerHTML
                            }"""
                        )

                        if self.logger:
                            self.logger.debug(f"  Found popular times with selector: {selector}")
                            self.logger.debug(
                                f"  Popular times HTML length: {len(html) if html else 0}"
                            )

                        if html and "C7xf8b" in html:
                            return html

                        # Keep the matched section even when Google changes the wrapper,
                        # but prefer the full container when available.
                        return html
                except PlaywrightTimeout:
                    continue

            if self.logger:
                self.logger.debug("  Popular times section not found with any selector")

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting popular times: {e}")

        return None

    def _extract_reviews(self, max_reviews: int = 10) -> list:
        """
        Extract review HTML elements
        """
        reviews = []
        seen_reviews = set()

        try:
            # Click on reviews tab
            self._click_reviews_tab()
            time.sleep(3)  # Wait for reviews to load
            self._sort_reviews_by_latest()
            time.sleep(2)

            # Scroll to load reviews
            self._scroll_reviews_panel(max_reviews)
            self._expand_review_text_buttons()

            # Try multiple selectors for review elements
            selectors = [
                '.jftiEf',  # Original selector
                'div[data-review-id]',  # Review with data attribute
                '[jsaction*="review"]',  # Generic review div
            ]

            for selector in selectors:
                review_elements = self.page.query_selector_all(selector)
                if self.logger:
                    self.logger.debug(
                        f"  Review selector {selector}: {len(review_elements)} candidates"
                    )

                if len(review_elements) > 0:
                    if self.logger:
                        self.logger.debug(f"  Found {len(review_elements)} reviews with selector: {selector}")

                    for idx, element in enumerate(review_elements[:max_reviews]):
                        if not self._looks_like_review_card(element):
                            if self.logger:
                                self.logger.debug(
                                    f"  Review candidate skipped [{selector} #{idx+1}]: missing parser markers"
                                )
                            continue

                        html = self._get_outer_html(element)

                        if not html or html in seen_reviews:
                            if self.logger:
                                self.logger.debug(
                                    f"  Review candidate skipped [{selector} #{idx+1}]: empty or duplicate HTML"
                                )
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

            if len(reviews) == 0 and self.logger:
                self.logger.debug(f"  No reviews found with any selector")

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting reviews: {e}")
                import traceback
                self.logger.debug(f"  Traceback: {traceback.format_exc()}")

        return reviews

    def _get_outer_html(self, element) -> Optional[str]:
        try:
            return element.evaluate("el => el.outerHTML")
        except Exception:
            return None

    def _looks_like_review_card(self, element) -> bool:
        """
        Only keep nodes that look like a full review card.
        The downstream parser expects these marker classes to exist.
        """
        try:
            markers = [
                ".d4r55",   # user name
                ".kvMYJc",  # rating
                ".MyEned",  # review body container
                ".rsqaWe",  # review date
                ".RfnDt",   # local guide / review count
            ]

            matched = 0
            for selector in markers:
                if element.query_selector(selector):
                    matched += 1

            if self.logger:
                self.logger.debug(f"  Review marker match count: {matched}/5")

            # Require at least two review-specific markers so broad fallback
            # selectors do not capture unrelated text blocks.
            return matched >= 2
        except Exception:
            return False

    def _click_reviews_tab(self):
        """
        Click on the reviews tab to show reviews
        """
        try:
            # Strategy 1: exact review tab button for Google Maps place tabs
            selectors = [
                'button[role="tab"][aria-label*=" のクチコミ"]',
                'button[role="tab"][aria-label$="のクチコミ"]',
                'button[role="tab"][aria-label*=" の口コミ"]',
                'button[role="tab"][aria-label$="の口コミ"]',
                'button[role="tab"][data-tab-index="2"][aria-label*="クチコミ"]',
                'button[role="tab"][data-tab-index="2"][aria-label*="口コミ"]',
                'button[role="tab"][data-tab-index="2"]',
            ]
            review_tab = None
            used_selector = None
            for selector in selectors:
                review_tab = self.page.query_selector(selector)
                if review_tab:
                    used_selector = selector
                    break

            if review_tab:
                if self.logger:
                    self.logger.debug(f"  Found review tab with selector: {used_selector}")
                review_tab.click()
                time.sleep(2)
                return

            # Strategy 2: inspect only tab buttons and require explicit review text.
            buttons = self.page.query_selector_all('button[role="tab"]')
            for button in buttons:
                try:
                    text = button.inner_text()
                    aria = button.get_attribute("aria-label") or ""
                    if (
                        ("クチコミ" in text or "口コミ" in text or "Reviews" in text)
                        and ("クチコミ" in aria or "口コミ" in aria or "Reviews" in aria)
                    ):
                        if self.logger:
                            self.logger.debug(f"  Found review tab with text/aria: text={text} aria={aria}")
                        button.click()
                        time.sleep(2)
                        return
                except Exception:
                    continue

            # Strategy 3: Look for generic tab roles beyond button with strict review markers.
            tabs = self.page.query_selector_all('[role="tab"]')
            for tab in tabs:
                try:
                    text = tab.inner_text()
                    aria = tab.get_attribute("aria-label") or ""
                    if (
                        ("クチコミ" in text or "口コミ" in text or "Reviews" in text)
                        and ("クチコミ" in aria or "口コミ" in aria or "Reviews" in aria)
                    ):
                        if self.logger:
                            self.logger.debug(f"  Found review tab in generic role=tab: text={text} aria={aria}")
                        tab.click()
                        time.sleep(2)
                        return
                except Exception:
                    continue

            if self.logger:
                self.logger.debug(f"  No review tab found after trying all strategies")

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Could not click reviews tab: {e}")

    def _sort_reviews_by_latest(self):
        """
        Open the review sort dropdown and switch to newest-first ordering.
        """
        try:
            sort_button_selectors = [
                'div.TrU0dc.yEaq6c.kdfrQc.WY7ZIb > button.S9kvJb[aria-label="クチコミの並べ替え"][data-value="並べ替え"]',
                'button.S9kvJb[aria-label="クチコミの並べ替え"][data-value="並べ替え"]',
                'button.S9kvJb[jsaction*="pane.wfvdle57"][aria-label="クチコミの並べ替え"]',
            ]
            sort_button = None
            used_selector = None
            for selector in sort_button_selectors:
                sort_button = self.page.query_selector(selector)
                if sort_button:
                    used_selector = selector
                    break

            if not sort_button:
                if self.logger:
                    self.logger.debug("  Review sort button not found")
                return

            if self.logger:
                self.logger.debug(f"  Review sort button found with selector: {used_selector}")

            sort_button.click(timeout=2000)
            time.sleep(1)

            dropdown_items = self.page.query_selector_all("div.fxNQSd")
            if self.logger:
                self.logger.debug(f"  Review sort dropdown items: {len(dropdown_items)}")

            for idx, item in enumerate(dropdown_items):
                try:
                    text = (item.inner_text() or "").strip()
                    if self.logger:
                        self.logger.debug(f"  Review sort option [{idx+1}]: {text}")

                    if any(keyword in text for keyword in ("最新", "Newest", "Most recent", "新しい順")):
                        item.click(timeout=2000)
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

    def _scroll_reviews_panel(self, target_reviews: int = 10):
        """
        Scroll the reviews panel to load more reviews
        """
        try:
            scrollable = self._find_reviews_scrollable()

            if not scrollable:
                if self.logger:
                    self.logger.debug(f"  No scrollable container found")
                return

            initial_count = max(
                len(self.page.query_selector_all('.jftiEf')),
                len(self.page.query_selector_all('div[data-review-id]')),
                len(self.page.query_selector_all('[jsaction*="review"]'))
            )
            initial_metrics = self._get_scroll_metrics(scrollable)

            if self.logger:
                self.logger.debug(
                    f"  Initial review state: reviews={initial_count}, "
                    f"scrollHeight={initial_metrics['height']}, "
                    f"clientHeight={initial_metrics['client']}, "
                    f"scrollTop={initial_metrics['top']}"
                )

            if initial_count >= target_reviews:
                if self.logger:
                    self.logger.debug(f"  Initial reviews already satisfy target: {initial_count}")
                return

            if initial_metrics["height"] <= initial_metrics["client"]:
                if self.logger:
                    self.logger.debug("  Reviews panel is not scrollable; stopping review scroll")
                return

            last_count = initial_count
            max_attempts = max(0, self.review_scroll_attempts)
            stalled_attempts = 0

            for attempt in range(max_attempts):
                metrics_before = self._get_scroll_metrics(scrollable)
                self._scroll_reviews_step(scrollable)
                time.sleep(1.5)  # Increased wait time
                if attempt == 0 or attempt % 2 == 1:
                    self._expand_review_text_buttons()
                metrics_after = self._get_scroll_metrics(scrollable)

                # Check current review count using multiple selectors
                current_count = max(
                    len(self.page.query_selector_all('.jftiEf')),
                    len(self.page.query_selector_all('div[data-review-id]')),
                    len(self.page.query_selector_all('[jsaction*="review"]'))
                )

                if self.logger and attempt % 3 == 0:
                    self.logger.debug(
                        f"  Scroll attempt {attempt+1}/{max_attempts}: "
                        f"{current_count} reviews, "
                        f"scrollTop {metrics_before['top']} -> {metrics_after['top']}, "
                        f"scrollHeight={metrics_after['height']}, "
                        f"clientHeight={metrics_after['client']}"
                    )

                if current_count >= target_reviews:
                    if self.logger:
                        self.logger.debug(f"  Reached target review count: {current_count}")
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

    def _find_reviews_scrollable(self):
        """
        Find the actual scrollable reviews panel rather than the page shell.
        """
        selectors = [
            'div[role="feed"]',
            '.m6QErb.DxyBCb.kA9KIf.dS8AEf',
            '.m6QErb[aria-label*="クチコミ"]',
            '.m6QErb[aria-label*="レビュー"]',
            '.m6QErb[aria-label*="reviews"]',
            '.m6QErb[tabindex="0"]',
            '.m6QErb',
        ]

        for selector in selectors:
            elements = self.page.query_selector_all(selector)
            for idx, element in enumerate(elements):
                metrics = self._get_scroll_metrics(element)
                has_reviews = (
                    element.query_selector('.jftiEf')
                    or element.query_selector('div[data-review-id]')
                    or element.query_selector('[jsaction*="review"]')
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

    def _get_scroll_metrics(self, element) -> Dict[str, int]:
        try:
            return element.evaluate(
                """el => ({
                    top: Math.floor(el.scrollTop || 0),
                    height: Math.floor(el.scrollHeight || 0),
                    client: Math.floor(el.clientHeight || 0)
                })"""
            )
        except Exception:
            return {"top": 0, "height": 0, "client": 0}

    def _scroll_reviews_step(self, scrollable):
        """
        Scroll the reviews panel in smaller increments so lazy-loading fires.
        """
        try:
            box = scrollable.bounding_box()
            if box:
                self.page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                self.page.mouse.wheel(0, box["height"] * 0.9)
        except Exception:
            pass

        try:
            scrollable.evaluate(
                """el => {
                    const step = Math.max(400, Math.floor(el.clientHeight * 0.9))
                    el.scrollBy(0, step)
                }"""
            )
        except Exception:
            pass

    def _expand_review_text_buttons(self):
        """
        Expand truncated review bodies by clicking the "more" buttons inside
        loaded review cards.
        """
        selectors = [
            "button.w8nwRe",
            ".w8nwRe button",
            "button[jsaction*='expand']",
        ]

        clicked = 0
        for selector in selectors:
            try:
                buttons = self.page.query_selector_all(selector)
            except Exception:
                continue

            for button in buttons:
                try:
                    if not button.is_visible():
                        continue

                    text = (button.inner_text() or "").strip().lower()
                    aria = (button.get_attribute("aria-label") or "").strip().lower()
                    if text and text not in {"more", "もっと見る", "全文を表示", "read more"} and \
                       aria and aria not in {"more", "もっと見る", "全文を表示", "read more"}:
                        # Allow the known class selector but avoid unrelated visible buttons.
                        if selector != "button.w8nwRe":
                            continue

                    button.scroll_into_view_if_needed(timeout=1000)
                    button.click(timeout=1000)
                    clicked += 1
                    time.sleep(0.1)
                except Exception:
                    continue

            if clicked > 0 and self.logger:
                self.logger.debug(f"  Expanded review text buttons with selector {selector}: {clicked}")


def crawl_google_maps(query: str, review_count: int = 10, headless: bool = False,
                       timeout_seconds: int = 30) -> Optional[Dict[str, Any]]:
    """
    Convenience function to crawl a Google Maps place by query
    """
    with GoogleMapsCrawler(headless=headless, timeout_seconds=timeout_seconds) as crawler:
        place_url = crawler.search_place(query)

        if not place_url:
            return None

        result = crawler.crawl_place(place_url, review_count=review_count)
        result["query"] = query

        return result
