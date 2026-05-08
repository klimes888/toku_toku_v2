#!/usr/bin/env bash
set -euo pipefail

PYTHON_BIN="python3"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CRAWLER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$CRAWLER_ROOT/.." && pwd)"

if [[ -x "$REPO_ROOT/venv/bin/python" ]]; then
  PYTHON_BIN="$REPO_ROOT/venv/bin/python"
fi

if ! "$PYTHON_BIN" -c "import requests, bs4" >/dev/null 2>&1; then
  echo "Crawler Python dependencies are missing for: $PYTHON_BIN" >&2
  echo "Run \`pnpm crawler:setup\` first, then retry." >&2
  exit 1
fi

args=("$@")
arg_count=${#args[@]}

if (( arg_count > 0 )) && [[ "${args[0]}" == "--" ]]; then
  args=("${args[@]:1}")
  arg_count=${#args[@]}
fi

if (( arg_count > 0 )); then
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/list-up-store/start.py" "${args[@]}"
else
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/list-up-store/start.py"
fi

CONFIG_PATH="$CRAWLER_ROOT/src/list-up-store/config.json"
for ((i=0; i<arg_count; i++)); do
  if [[ "${args[$i]}" == "--config" ]]; then
    next_index=$((i + 1))
    if (( next_index < arg_count )); then
      CONFIG_PATH="${args[$next_index]}"
    fi
  fi
done

"$PYTHON_BIN" - "$CONFIG_PATH" <<'PY'
import json
import pathlib
import re
import shutil
import sys

config_path = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if not config_path:
    sys.exit(0)
if not config_path.exists():
    sys.exit(0)
try:
    config = json.loads(config_path.read_text(encoding="utf-8"))
except Exception:
    sys.exit(0)

base_dir = config.get("output", {}).get("base_dir", "outputs/list-up-store/tabelog")
base_path = pathlib.Path(base_dir)
if not base_path.is_absolute():
    base_path = config_path.parents[2] / base_dir

raw_dir = base_path / "raw"
if not raw_dir.exists():
    dated_dirs = sorted(
        path
        for path in base_path.iterdir()
        if path.is_dir() and re.fullmatch(r"\d{8}_\d{6}", path.name)
    ) if base_path.exists() else []
    if dated_dirs:
        raw_dir = dated_dirs[-1] / "raw"
if raw_dir.exists():
    shutil.rmtree(raw_dir)
PY

upload_args=(--outputs-dir "$CRAWLER_ROOT/outputs")
if [[ -n "${CRAWLER_S3_BUCKET:-}" ]]; then
  upload_args+=(--bucket "$CRAWLER_S3_BUCKET")
fi
if [[ -n "${CRAWLER_S3_PREFIX:-}" ]]; then
  upload_args+=(--prefix "$CRAWLER_S3_PREFIX")
fi

PYTHONPATH="$CRAWLER_ROOT/src" "$PYTHON_BIN" -m common.s3_upload "${upload_args[@]}"
