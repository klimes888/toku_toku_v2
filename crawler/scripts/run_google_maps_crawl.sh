#!/usr/bin/env bash
set -euo pipefail

PYTHON_BIN="python3"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CRAWLER_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$CRAWLER_ROOT/.." && pwd)"

# Use venv if available
if [[ -x "$REPO_ROOT/venv/bin/python" ]]; then
  PYTHON_BIN="$REPO_ROOT/venv/bin/python"
fi

# Check dependencies
if ! "$PYTHON_BIN" -c "import playwright, bs4" >/dev/null 2>&1; then
  echo "Google Maps crawler dependencies are missing for: $PYTHON_BIN" >&2
  echo "Run \`pnpm crawler:setup\` first, then retry." >&2
  exit 1
fi

# Check if Playwright browsers are installed
if ! "$PYTHON_BIN" -c "from playwright.sync_api import sync_playwright; p = sync_playwright().start(); b = p.chromium.launch(); b.close(); p.stop()" >/dev/null 2>&1; then
  echo "Playwright browsers not installed." >&2
  echo "Run: $PYTHON_BIN -m playwright install chromium" >&2
  exit 1
fi

# Parse arguments
args=("$@")
arg_count=${#args[@]}

# Remove leading '--' if present
if (( arg_count > 0 )) && [[ "${args[0]}" == "--" ]]; then
  args=("${args[@]:1}")
  arg_count=${#args[@]}
fi

# Run the crawler
if (( arg_count > 0 )); then
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/google/start.py" "${args[@]}"
else
  "$PYTHON_BIN" "$CRAWLER_ROOT/src/google/start.py"
fi

echo ""
echo "Google Maps crawling complete!"
echo "Output saved to: $CRAWLER_ROOT/outputs/google_crawler"
