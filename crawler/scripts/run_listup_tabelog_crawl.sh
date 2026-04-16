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
if (( ${#args[@]} > 0 )) && [[ "${args[0]}" == "--" ]]; then
  args=("${args[@]:1}")
fi

if (( ${#args[@]} > 0 )); then
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/crawler/list_up_start.py" "${args[@]}"
else
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/crawler/list_up_start.py"
fi
