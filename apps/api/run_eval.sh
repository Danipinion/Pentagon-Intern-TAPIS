#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ -x "../../ai-engine/.venv/bin/python" ]; then
  PY_BIN="../../ai-engine/.venv/bin/python"
else
  PY_BIN="python3"
fi

exec "$PY_BIN" eval_suite.py "$@"
