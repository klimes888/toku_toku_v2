"""
Google Maps crawler using Playwright with a visible browser by default.
"""
import time
from typing import Optional, Dict, Any
from playwright.sync_api import sync_playwright, Page, Browser, TimeoutError as PlaywrightTimeout


class GoogleMapsCrawler:
    def __init__(
        self,
        headless: bool = False,
        timeout_seconds: int = 30,
        review_scroll_attempts: int = 15,
        logger=None,
    ):
        self.headless = headless
        self.timeout_ms = timeout_seconds * 1000
        self.review_scroll_attempts = review_scroll_attempts
        self.playwright = None
        self.browser: Optional[Browser] = None
        self.page: Optional[Page] = None
        self.logger = logger

    def __enter__(self):
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(
            headless=self.headless,
            slow_mo=200 if not self.headless else 0,
            args=[
                "--lang=ja-JP",
                "--disable-blink-features=AutomationControlled",
            ],
        )
        self.page = self.browser.new_page(
            viewport={"width": 1440, "height": 1800},
            locale="ja-JP",
            user_agent=(
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
        )
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.page:
            self.page.close()
        if self.browser:
            self.browser.close()
        if self.playwright:
            self.playwright.stop()

    def navigate_to_url(self, url: str) -> Optional[str]:
        """
        Navigate to a Google Maps URL and return the final place URL
        Actively monitors URL changes instead of fixed waiting
        """
        try:
            if self.logger:
                self.logger.debug(f"  Navigating to: {url}")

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

    def search_place(self, query: str) -> Optional[str]:
        """
        Search for a place on Google Maps and return the place URL
        Actively monitors URL changes instead of fixed waiting
        """
        search_url = f"https://www.google.com/maps/search/{query}"

        if self.logger:
            self.logger.log_search_url(query, search_url)

        try:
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
            "reviews": []
        }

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

            # Extract popular times HTML if available
            if self.logger:
                self.logger.debug(f"  Extracting popular times...")
            popular_times_html = self._extract_popular_times()
            result["popular_times"] = popular_times_html
            if self.logger:
                self.logger.debug(
                    f"  Popular times raw DOM: {'found' if popular_times_html else 'missing'}"
                )

            # Extract reviews
            if self.logger:
                self.logger.debug(f"  Extracting reviews...")
            reviews_html = self._extract_reviews(review_count)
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

        return result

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
                ".wiI7pd",  # review body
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
            # Try multiple strategies to find and click the reviews tab

            # Strategy 1: Look for tab with aria-label containing "レビュー" or "Reviews"
            review_tab = self.page.query_selector('button[aria-label*="レビュー"], button[aria-label*="Reviews"], button[aria-label*="reviews"]')
            if review_tab:
                if self.logger:
                    self.logger.debug(f"  Found review tab by aria-label")
                review_tab.click()
                time.sleep(2)
                return

            # Strategy 2: Look for buttons with specific text content
            buttons = self.page.query_selector_all('button[role="tab"]')
            for button in buttons:
                try:
                    text = button.inner_text()
                    if 'レビュー' in text or 'クチコミ' in text or text.lower() == 'reviews':
                        if self.logger:
                            self.logger.debug(f"  Found review tab with text: {text}")
                        button.click()
                        time.sleep(2)
                        return
                except:
                    continue

            # Strategy 3: Fallback - search all buttons (limited to first 100)
            if self.logger:
                self.logger.debug(f"  Trying fallback button search...")

            buttons = self.page.query_selector_all('button')
            for button in buttons[:100]:
                try:
                    text = button.inner_text().lower()
                    if 'レビュー' in text or 'review' in text or 'クチコミ' in text:
                        if self.logger:
                            self.logger.debug(f"  Found review button (fallback): {text}")
                        button.click()
                        time.sleep(2)
                        return
                except:
                    continue

            if self.logger:
                self.logger.debug(f"  No review tab found after trying all strategies")

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Could not click reviews tab: {e}")

    def _scroll_reviews_panel(self, target_reviews: int = 10):
        """
        Scroll the reviews panel to load more reviews
        """
        try:
            # Try multiple strategies to find scrollable container
            scrollable_selectors = [
                '[role="main"]',
                '.m6QErb',  # Reviews container
                'div[tabindex="-1"]',  # Scrollable div
            ]

            scrollable = None
            for selector in scrollable_selectors:
                scrollable = self.page.query_selector(selector)
                if scrollable:
                    if self.logger:
                        self.logger.debug(f"  Found scrollable container: {selector}")
                    break

            if not scrollable:
                if self.logger:
                    self.logger.debug(f"  No scrollable container found")
                return

            last_count = 0
            max_attempts = max(0, self.review_scroll_attempts)
            for attempt in range(max_attempts):
                # Scroll down
                scrollable.evaluate('el => el.scrollTop = el.scrollHeight')
                time.sleep(1.5)  # Increased wait time
                self._expand_review_text_buttons()

                # Check current review count using multiple selectors
                current_count = max(
                    len(self.page.query_selector_all('.jftiEf')),
                    len(self.page.query_selector_all('div[data-review-id]')),
                    len(self.page.query_selector_all('[jsaction*="review"]'))
                )

                if self.logger and attempt % 3 == 0:
                    self.logger.debug(f"  Scroll attempt {attempt+1}/{max_attempts}: {current_count} reviews")

                if current_count >= target_reviews:
                    if self.logger:
                        self.logger.debug(f"  Reached target review count: {current_count}")
                    break

                if current_count == last_count:
                    if self.logger:
                        self.logger.debug(f"  No new reviews after scrolling")
                    break

                last_count = current_count

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error scrolling reviews: {e}")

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
