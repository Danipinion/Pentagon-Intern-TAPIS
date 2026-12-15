#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="${1:-dev}"
SUBFLAG="${2:-}"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

API_PID=""
WEB_PID=""

cleanup() {
  echo ""
  echo "Menghentikan layanan TAPIS..."
  if [[ -n "$WEB_PID" ]] && kill -0 "$WEB_PID" 2>/dev/null; then
    kill "$WEB_PID" 2>/dev/null || true
  fi
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
}

usage() {
  cat <<'EOF'
Pemakaian:
  ./start.sh dev            Jalankan mode development (Go API + AI worker + Vite dev)
  ./start.sh prod           Build & jalankan mode production lokal (binary Go + Vite preview)
  ./start.sh prod --docker  Build & jalankan stack production penuh via Docker Compose
  ./start.sh stop           Hentikan stack Docker Compose (jika memakai --docker)
EOF
}

check_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: perintah '$1' tidak ditemukan." >&2
    exit 1
  fi
}

case "$MODE" in
  dev)
    check_cmd go
    check_cmd pnpm
    trap cleanup EXIT INT TERM

    echo "[1/2] Menjalankan backend Go + AI Engine (port ${AI_PORT:-8001})..."
    (cd "$ROOT_DIR/apps/api" && go run .) &
    API_PID=$!

    echo "[2/2] Menjalankan frontend Vite dev (port 5173)..."
    pnpm --dir "$ROOT_DIR" --filter @tapis/web dev &
    WEB_PID=$!

    echo "TAPIS Development aktif. Tekan Ctrl+C untuk berhenti."
    wait -n "$API_PID" "$WEB_PID"
    ;;

  prod)
    if [[ "$SUBFLAG" == "--docker" ]]; then
      check_cmd docker
      echo "Membangun & menjalankan TAPIS Production via Docker Compose..."
      docker compose -f "$ROOT_DIR/docker-compose.yml" up -d --build
      echo "TAPIS Production (Docker) berjalan. Cek log dengan: docker compose logs -f"
      exit 0
    fi

    check_cmd go
    check_cmd pnpm
    trap cleanup EXIT INT TERM

    mkdir -p "$ROOT_DIR/bin"
    echo "[1/4] Build binary backend Go..."
    (cd "$ROOT_DIR/apps/api" && go build -o "$ROOT_DIR/bin/tapis-backend" .)

    echo "[2/4] Build frontend production..."
    pnpm --dir "$ROOT_DIR" --filter @tapis/web build

    echo "[3/4] Menjalankan tapis-backend (port ${AI_PORT:-8001})..."
    (cd "$ROOT_DIR/apps/api" && "$ROOT_DIR/bin/tapis-backend") &
    API_PID=$!

    echo "[4/4] Menjalankan frontend preview (port ${WEB_PORT:-4173})..."
    pnpm --dir "$ROOT_DIR" --filter @tapis/web preview --host 0.0.0.0 --port "${WEB_PORT:-4173}" &
    WEB_PID=$!

    echo "TAPIS Production lokal aktif. Tekan Ctrl+C untuk berhenti."
    wait -n "$API_PID" "$WEB_PID"
    ;;

  stop)
    check_cmd docker
    docker compose -f "$ROOT_DIR/docker-compose.yml" down
    ;;

  -h|--help|help)
    usage
    ;;

  *)
    echo "Mode tidak dikenal: $MODE" >&2
    usage
    exit 1
    ;;
esac
