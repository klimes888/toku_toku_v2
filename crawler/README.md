# Toku Toku Crawler

Python crawler utilities for collecting store data.

## Setup

From the repository root:

```sh
pnpm crawler:setup
```

This creates `venv/` at the repository root and installs `crawler/requirements.txt`.

## List Up Tabelog Stores

Run the list-up crawler from the repository root:

```sh
pnpm crawler:list-up-store
```

For a quick no-network smoke test:

```sh
pnpm crawler:list-up-store -- --max-pages 0
```

Direct Python execution is also supported:

```sh
./venv/bin/python crawler/src/list-up-store/start.py
```

Outputs are written under:

```text
crawler/outputs/list-up-store/tabelog/
```

## Tabelog Detail Crawl From List-Up

Run the detail crawler in `stores` registration order from:

```text
crawler/outputs/list-up-store/tabelog/tabelog_fukuoka_izakaya.json
```

```sh
pnpm crawler:tabelog-detail
```

Range selection is controlled by [crawler/src/crawler/config.json](/Users/day.kim/Desktop/勉強/toku_toku_v2/crawler/src/crawler/config.json):

- `crawl.start`: `0` means from the first store, `5` means from the 5th store
- `crawl.end`: inclusive end ordinal from `1` to max

CLI overrides are also supported:

```sh
pnpm crawler:tabelog-detail -- --start 5 --end 10
```

## Cleanup

Cleanup now targets the Tabelog detail crawl output directly, with no config file required.

```sh
pnpm crawler:cleanup
```

Defaults:

- input: `crawler/outputs/tabelog-detail`
- output: `crawler/outputs/cleanup/tabelog`
- logs: `crawler/outputs/cleanup/logs`

## Extract

Extract reads the cleanup output and writes a compact semantic payload per store.

```sh
pnpm crawler:extract
```

Defaults:

- input: `crawler/outputs/cleanup/tabelog`
- output: `crawler/outputs/extract`
- template: `crawler/src/extract/store_standard.ts`

## S3 Upload

After `pnpm crawler:list-up-store` finishes, the script uploads `crawler/outputs`
as a zip archive when `CRAWLER_S3_BUCKET` is set.

The S3 object name is:

```text
YYYYMMDD_HHMMSS_store_list_up.zip
```

Optional environment variables:

```sh
CRAWLER_S3_BUCKET=your-bucket
CRAWLER_S3_PREFIX=optional/path
AWS_REGION=ap-northeast-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

S3 upload uses `boto3` when available, then falls back to the AWS CLI. To install
the optional Python S3 dependency:

```sh
./venv/bin/python -m pip install -r crawler/requirements-s3.txt
```
