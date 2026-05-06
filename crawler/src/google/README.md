# Google Maps Crawler

Google Maps crawler that reads store names from Tabelog JSON and crawls Google Maps data including reviews and popular times.

## Features

- Sequential crawling with configurable start/end
- Headless browser support (can show browser for debugging)
- Automatic retry with browser UI if headless fails (e.g., login required)
- Extracts reviews and popular times data
- Parses HTML to clean JSON format
- **Comprehensive logging** - Both text logs and structured JSON logs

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
  "timeout_seconds": 30,
  "log_level": "INFO"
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
- `log_level`: Logging level (DEBUG, INFO, WARNING, ERROR)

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

## Logging

The crawler generates comprehensive logs in `crawler/outputs/google_crawler/logs/`:

### Text Log (`crawl_YYYYMMDD_HHMMSS.log`)
Human-readable log with timestamps:
```
2026-05-06 10:30:15 - INFO - Loading stores from ...
2026-05-06 10:30:16 - INFO - [1/108] Crawling: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:18 - INFO -   ✓ Success: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:18 - INFO -     - URL: https://www.google.com/maps/place/...
2026-05-06 10:30:18 - INFO -     - Reviews: 11
2026-05-06 10:30:18 - INFO -     - Popular times: Yes
```

### JSON Log (`crawl_YYYYMMDD_HHMMSS.json`)
Structured log for programmatic analysis:
```json
{
  "start_time": "2026-05-06T10:30:15.123456",
  "end_time": "2026-05-06T10:45:32.654321",
  "config": { ... },
  "summary": {
    "total": 108,
    "success": 105,
    "failed": 3
  },
  "stores": [
    {
      "index": 0,
      "store_name": "ひとくち餃子の頂 銀天町店",
      "status": "success",
      "url": "https://www.google.com/maps/place/...",
      "review_count": 11,
      "has_popular_times": true,
      "output_file": "0000_ひとくち餃子の頂_銀天町店.json",
      "error": null
    },
    {
      "index": 1,
      "store_name": "古民家バル ベルデ・ルッソ",
      "status": "failed",
      "url": null,
      "review_count": 0,
      "has_popular_times": false,
      "output_file": null,
      "error": "Store not found on Google Maps"
    }
  ]
}
```

### Log Information Included:
- Query used for search
- Google Maps URL found
- Number of reviews extracted
- Whether popular times data was available
- Success/failure status
- Error messages for failures
- Output file paths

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
