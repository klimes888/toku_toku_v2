#!/usr/bin/env bash
set -euo pipefail

# v2는 Google 매장 기준으로 Tabelog를 매칭하므로 통합 크롤러를 실행합니다.
PYTHON_BIN="python3"
if [[ -x "./venv/bin/python" ]]; then
  PYTHON_BIN="./venv/bin/python"
fi

"$PYTHON_BIN" -m v2.crawler.start "$@"
