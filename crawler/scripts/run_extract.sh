#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"

cleanup_root="${1:-${ROOT_DIR}/v2/cleanup/outputs/tabelog}"
output_root="${2:-${ROOT_DIR}/v2/extract/outputs}"
template_path="${3:-${ROOT_DIR}/v2/store_standard.ts}"

"${ROOT_DIR}/venv/bin/python" \
  "${ROOT_DIR}/v2/extract/start.py" \
  --cleanup-root "${cleanup_root}" \
  --output-root "${output_root}" \
  --template "${template_path}"
