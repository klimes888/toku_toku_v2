#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SERVER_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/../../../../../../../.." && pwd)

exec pnpm -C "$SERVER_DIR/apps/server" run seed:survey
