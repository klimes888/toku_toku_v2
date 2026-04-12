from __future__ import annotations

import argparse
import logging
import os
import subprocess
import tempfile
import zipfile
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Iterable


LOGGER = logging.getLogger("crawler-s3-upload")


@dataclass(frozen=True)
class S3UploadResult:
    bucket: str
    key: str
    source: Path


def build_store_list_up_key(prefix: str | None = None, uploaded_at: datetime | None = None) -> str:
    timestamp = (uploaded_at or datetime.now()).strftime("%Y%m%d_%H%M%S")
    filename = f"{timestamp}_store_list_up.zip"
    clean_prefix = (prefix or "").strip("/")

    if clean_prefix:
        return f"{clean_prefix}/{filename}"

    return filename


def iter_files(root: Path) -> Iterable[Path]:
    for path in sorted(root.rglob("*")):
        if path.is_file():
            yield path


def create_outputs_archive(outputs_dir: Path, archive_path: Path) -> Path:
    if not outputs_dir.exists():
        raise FileNotFoundError(f"Outputs directory does not exist: {outputs_dir}")

    with zipfile.ZipFile(archive_path, mode="w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in iter_files(outputs_dir):
            archive.write(path, path.relative_to(outputs_dir))

    return archive_path


def upload_with_boto3(archive_path: Path, bucket: str, key: str) -> None:
    try:
        import boto3
    except ImportError as exc:
        raise RuntimeError("boto3 is not installed") from exc

    boto3.client("s3").upload_file(str(archive_path), bucket, key)


def upload_with_aws_cli(archive_path: Path, bucket: str, key: str) -> None:
    subprocess.run(
        ["aws", "s3", "cp", str(archive_path), f"s3://{bucket}/{key}"],
        check=True,
    )


def upload_archive(archive_path: Path, bucket: str, key: str) -> None:
    try:
        upload_with_boto3(archive_path, bucket, key)
    except RuntimeError:
        upload_with_aws_cli(archive_path, bucket, key)


def upload_outputs_to_s3(
    outputs_dir: Path,
    bucket: str,
    prefix: str | None = None,
) -> S3UploadResult:
    key = build_store_list_up_key(prefix)

    with tempfile.TemporaryDirectory(prefix="crawler-s3-upload-") as temp_dir:
        archive_path = Path(temp_dir) / Path(key).name
        create_outputs_archive(outputs_dir, archive_path)
        upload_archive(archive_path, bucket, key)

    return S3UploadResult(bucket=bucket, key=key, source=outputs_dir)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Upload crawler outputs to S3")
    parser.add_argument("--outputs-dir", required=True)
    parser.add_argument("--bucket", default=os.getenv("CRAWLER_S3_BUCKET"))
    parser.add_argument("--prefix", default=os.getenv("CRAWLER_S3_PREFIX"))
    return parser.parse_args()


def main() -> None:
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
    args = parse_args()

    if not args.bucket:
        LOGGER.info("Skip S3 upload: CRAWLER_S3_BUCKET is not set")
        return

    result = upload_outputs_to_s3(
        outputs_dir=Path(args.outputs_dir),
        bucket=args.bucket,
        prefix=args.prefix,
    )
    LOGGER.info("Uploaded crawler outputs to s3://%s/%s", result.bucket, result.key)


if __name__ == "__main__":
    main()
