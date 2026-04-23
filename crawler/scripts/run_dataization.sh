#!/usr/bin/env bash
set -euo pipefail

PYTHON_BIN="python3"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CRAWLER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$CRAWLER_ROOT/.." && pwd)"

if [[ -x "$REPO_ROOT/venv/bin/python" ]]; then
  PYTHON_BIN="$REPO_ROOT/venv/bin/python"
fi

if ! "$PYTHON_BIN" -c "import json" >/dev/null 2>&1; then
  echo "Python runtime is not available for: $PYTHON_BIN" >&2
  exit 1
fi

extract_root="${1:-${CRAWLER_ROOT}/outputs/extract}"
output_root="${2:-${CRAWLER_ROOT}/outputs/dataization}"

"$PYTHON_BIN" \
  "${CRAWLER_ROOT}/src/dataization/start.py" \
  --extract-root "${extract_root}" \
  --output-root "${output_root}"
