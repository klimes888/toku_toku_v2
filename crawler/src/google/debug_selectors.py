"""
Debug script to check Google Maps selectors
"""
from google_crawler import GoogleMapsCrawler
import time

# Test with first store URL
test_url = 'https://www.google.com/maps/place/ひとくち餃子の頂+銀天町店/@33.5459922,130.4631558,17z/data=!3m1!4b1!4m6!3m5!1s0x35419166a01ae51d:0xf864693376344ed9!8m2!3d33.5459922!4d130.4631558!16s%2Fg%2F11xfp01wqn?entry=ttu&g_ep=EgoyMDI2MDUwMi4wIKXMDSoASAFQAw%3D%3D'

with GoogleMapsCrawler(headless=False, timeout_seconds=30) as crawler:
    print('=' * 80)
    print('Navigating to place...')
    crawler.page.goto(test_url, timeout=30000)
    print('Page loaded, waiting 5 seconds for dynamic content...')
    time.sleep(5)

    print('=' * 80)
    print('Checking for popular times selector: .UmE4Qe')
    popular_el = crawler.page.query_selector('.UmE4Qe')
    print(f'Popular times element found: {popular_el is not None}')

    print('=' * 80)
    print('Checking for review selector: .jftiEf')
    review_els = crawler.page.query_selector_all('.jftiEf')
    print(f'Review elements found: {len(review_els)}')

    print('=' * 80)
    print('Searching for buttons with レビュー...')
    buttons = crawler.page.query_selector_all('button')
    print(f'Total buttons: {len(buttons)}')

    review_button_found = False
    for i, button in enumerate(buttons[:50]):  # Check first 50
        try:
            text = button.inner_text()
            if 'レビュー' in text or 'review' in text.lower() or 'クチコミ' in text:
                print(f'  Button {i}: "{text}"')
                review_button_found = True
        except:
            pass

    if not review_button_found:
        print('No review button found in first 50 buttons')

    print('=' * 80)
    print('Saving screenshot for inspection...')
    crawler.page.screenshot(path='/tmp/google_maps_debug.png')
    print('Screenshot saved to: /tmp/google_maps_debug.png')

    print('=' * 80)
    print('Saving HTML for inspection...')
    with open('/tmp/google_maps_debug.html', 'w', encoding='utf-8') as f:
        f.write(crawler.page.content())
    print('HTML saved to: /tmp/google_maps_debug.html')

    print('=' * 80)
    print('Waiting 60 seconds for manual inspection...')
    print('You can inspect the browser window now.')
    time.sleep(60)
