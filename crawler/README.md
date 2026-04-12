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
