"""
Google Maps crawler using Playwright for headless browsing
"""
import time
from typing import Optional, Dict, Any
from playwright.sync_api import sync_playwright, Page, Browser, TimeoutError as PlaywrightTimeout


class GoogleMapsCrawler:
    def __init__(self, headless: bool = True, timeout_seconds: int = 30, logger=None):
        self.headless = headless
        self.timeout_ms = timeout_seconds * 1000
        self.playwright = None
        self.browser: Optional[Browser] = None
        self.page: Optional[Page] = None
        self.logger = logger

    def __enter__(self):
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(headless=self.headless)
        self.page = self.browser.new_page()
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
        """
        try:
            self.page.goto(url, timeout=self.timeout_ms)
            time.sleep(2)  # Wait for any redirects

            # Get current URL (after any redirects)
            current_url = self.page.url

            # If it's a place URL, return it
            if "/place/" in current_url:
                if self.logger:
                    self.logger.log_place_url(current_url)
                return current_url

            # If not a direct place URL, try to find and click first result
            try:
                self.page.wait_for_selector('a[href*="/place/"]', timeout=5000)
                first_result = self.page.query_selector('a[href*="/place/"]')

                if first_result:
                    href = first_result.get_attribute("href")
                    if href and href.startswith("http"):
                        if self.logger:
                            self.logger.log_place_url(href)
                        return href
                    elif href:
                        full_url = f"https://www.google.com{href}"
                        if self.logger:
                            self.logger.log_place_url(full_url)
                        return full_url

            except PlaywrightTimeout:
                if self.logger:
                    self.logger.debug(f"  No place found at URL: {url}")
                return None

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error navigating to URL {url}: {e}")
            return None

        return None

    def search_place(self, query: str) -> Optional[str]:
        """
        Search for a place on Google Maps and return the place URL
        """
        search_url = f"https://www.google.com/maps/search/{query}"

        if self.logger:
            self.logger.log_search_url(query, search_url)

        try:
            self.page.goto(search_url, timeout=self.timeout_ms)
            time.sleep(2)  # Wait for results to load

            # Get current URL (it should redirect to place page if found)
            current_url = self.page.url

            if "/place/" in current_url:
                if self.logger:
                    self.logger.log_place_url(current_url)
                return current_url

            # If not redirected, try to click first result
            try:
                # Wait for search results
                self.page.wait_for_selector('a[href*="/place/"]', timeout=5000)
                first_result = self.page.query_selector('a[href*="/place/"]')

                if first_result:
                    href = first_result.get_attribute("href")
                    if href and href.startswith("http"):
                        if self.logger:
                            self.logger.log_place_url(href)
                        return href
                    elif href:
                        full_url = f"https://www.google.com{href}"
                        if self.logger:
                            self.logger.log_place_url(full_url)
                        return full_url

            except PlaywrightTimeout:
                if self.logger:
                    self.logger.debug(f"  No place found for query: {query}")
                return None

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error searching for place {query}: {e}")
            return None

        return None

    def crawl_place(self, place_url: str, review_count: int = 10) -> Dict[str, Any]:
        """
        Crawl a Google Maps place page and extract data
        """
        result = {
            "url": place_url,
            "query": None,
            "review_count": 0,
            "popular_times": None,
            "reviews": []
        }

        try:
            self.page.goto(place_url, timeout=self.timeout_ms)
            time.sleep(2)

            # Extract popular times HTML if available
            popular_times_html = self._extract_popular_times()
            result["popular_times"] = popular_times_html

            # Extract reviews
            reviews_html = self._extract_reviews(review_count)
            result["reviews"] = reviews_html
            result["review_count"] = len(reviews_html)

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
            # Wait for popular times section
            self.page.wait_for_selector('.UmE4Qe', timeout=5000)
            element = self.page.query_selector('.UmE4Qe')

            if element:
                return element.inner_html()

        except PlaywrightTimeout:
            if self.logger:
                self.logger.debug("  Popular times section not found")

        return None

    def _extract_reviews(self, max_reviews: int = 10) -> list:
        """
        Extract review HTML elements
        """
        reviews = []

        try:
            # Click on reviews tab
            self._click_reviews_tab()
            time.sleep(2)

            # Scroll to load reviews
            self._scroll_reviews_panel(max_reviews)

            # Extract review elements
            review_elements = self.page.query_selector_all('.jftiEf')

            for element in review_elements[:max_reviews]:
                html = element.inner_html()
                reviews.append(html)

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error extracting reviews: {e}")

        return reviews

    def _click_reviews_tab(self):
        """
        Click on the reviews tab to show reviews
        """
        try:
            # Look for reviews button/tab
            buttons = self.page.query_selector_all('button')

            for button in buttons:
                text = button.inner_text().lower()
                if 'レビュー' in text or 'review' in text or 'クチコミ' in text:
                    button.click()
                    time.sleep(1)
                    return

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Could not click reviews tab: {e}")

    def _scroll_reviews_panel(self, target_reviews: int = 10):
        """
        Scroll the reviews panel to load more reviews
        """
        try:
            # Find scrollable reviews container
            scrollable = self.page.query_selector('[role="main"]')

            if not scrollable:
                return

            last_count = 0
            for _ in range(10):  # Max 10 scroll attempts
                # Scroll down
                scrollable.evaluate('el => el.scrollTop = el.scrollHeight')
                time.sleep(1)

                # Check current review count
                current_count = len(self.page.query_selector_all('.jftiEf'))

                if current_count >= target_reviews:
                    break

                if current_count == last_count:
                    break

                last_count = current_count

        except Exception as e:
            if self.logger:
                self.logger.debug(f"  Error scrolling reviews: {e}")


def crawl_google_maps(query: str, review_count: int = 10, headless: bool = True,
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
