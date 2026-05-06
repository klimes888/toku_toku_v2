# Google Maps Crawler

Google Maps crawler that reads store names from Tabelog JSON and crawls Google Maps data including reviews and popular times.

## Features

- Sequential crawling with configurable start/end
- Headless browser support (can show browser for debugging)
- Automatic retry with browser UI if headless fails (e.g., login required)
- Extracts reviews and popular times data
- Parses HTML to clean JSON format

## Configuration

Edit `config.json` to configure:

```json
{
  "input_file": "crawler/outputs/list-up-store/tabelog/tabelog_fukuoka_izakaya.json",
  "output_dir": "crawler/outputs/google_crawler",
  "start": 0,
  "end": null,
  "headless": true,
  "review_count": 10,
  "delay_seconds": 2.0,
  "timeout_seconds": 30
}
```

- `input_file`: Path to tabelog JSON file with store names
- `output_dir`: Directory to save crawled data
- `start`: Starting index (0-based)
- `end`: Ending index (null = all stores)
- `headless`: Run browser in headless mode
- `review_count`: Number of reviews to extract per store
- `delay_seconds`: Delay between each store crawl
- `timeout_seconds`: Timeout for page loads

## Usage

### Basic usage

```bash
cd crawler/src/google
python start.py
```

### Using custom config

```bash
cd crawler/src/google
python start.py custom_config.json
```

### Example: Crawl stores 0-10

Edit `config.json`:
```json
{
  "start": 0,
  "end": 10
}
```

## Output Format

Each store is saved as a JSON file:

```
crawler/outputs/google_crawler/
  0000_store_name.json
  0001_store_name.json
  ...
```

Each file contains:

```json
{
  "query": "魚一番 博多駅前店",
  "url": "https://www.google.com/maps/place/...",
  "popular_times": {
    "sun": { "closed": false, "hours": { "18": 49, "19": 59, ... } },
    "mon": { "closed": false, "hours": { ... } },
    ...
  },
  "reviews": [
    {
      "rating": 4,
      "user": {
        "name": "みぃ",
        "local_guide": true,
        "review_count": 61
      },
      "review_text": "家族で来店...",
      "review_date": "4 か月前"
    },
    ...
  ],
  "review_count": 10
}
```

## Requirements

Install Playwright:

```bash
pip install playwright beautifulsoup4
playwright install chromium
```

## Troubleshooting

### Browser doesn't show when needed

Set `headless: false` in config.json to always show the browser.

### Login required

If Google Maps requires login, the crawler will automatically detect this and show the browser. You can login manually and the crawler will continue.

### Selectors not working

Google Maps may change their HTML structure. Update selectors in `google_crawler.py`:
- `.UmE4Qe` - Popular times container
- `.jftiEf` - Review items
- `.d4r55` - User name
- etc.
