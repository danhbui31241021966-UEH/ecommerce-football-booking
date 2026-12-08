#!/usr/bin/env bash
# Chạy toàn bộ e2e tuần tự ở 390 và 1280 trên một trong hai bên, kết quả ở e2e/out/<mock|real>/matrix.txt:
#   bash scripts/e2e-parity.sh mock    prototype tĩnh (js/api-mock.js) ở cổng PROTO_PORT (mặc định 4109) + service mail capture ở MAIL_PORT (4129)
#   bash scripts/e2e-parity.sh real    Express + MySQL dùng một lần trên VPS (cần `bash scripts/test-env.sh up` và `api` trước), tunnel HTTP cổng API_PORT (3008)
# Biến: CHROME_PATH (trình duyệt), BROWSER_LOCK (+ BROWSER_LOCK_WHO) để mỗi flow giữ khóa trình duyệt riêng, WIDTHS="390 1280", ONLY=flow1,flow2,
# GGO_SERVE_ENV=test (mặc định ở đây: bỏ giới hạn đăng nhập 30 lần/15 phút/IP, khác biệt duy nhất so với development), GGO_SERVE_DEV=false để tắt công cụ dev.
set -euo pipefail
cd "$(dirname "$0")/.."
side=${1:?dùng: bash scripts/e2e-parity.sh mock|real}
widths=${WIDTHS:-"390 1280"}
rm -rf "e2e/out/$side"
pids=()
cleanup() { for p in "${pids[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT
if [ "$side" = mock ]; then
  PORT=${PROTO_PORT:-4109}; MP=${MAIL_PORT:-4129}
  export U=http://127.0.0.1:$PORT MAIL_CAPTURE_DIR="$PWD/e2e/out/mail-capture"
  mkdir -p "$MAIL_CAPTURE_DIR"
  PROTO_PORT=$PORT MAIL_UPSTREAM=http://127.0.0.1:$MP node scripts/prototype-server.js >e2e/out/proto.log 2>&1 </dev/null & pids+=($!)
  startmail() { # giới hạn 10 mail xác nhận/giờ/IP: dựng lại service mail cho từng khổ
    [ -n "${mailpid:-}" ] && kill "$mailpid" 2>/dev/null || true
    rm -f "$MAIL_CAPTURE_DIR"/*.json
    MAIL_PORT=$MP MAIL_HOST=127.0.0.1 MAIL_TOKEN_SECRET=$(openssl rand -hex 32) MAIL_ALLOWED_ORIGINS=$U MAIL_TRANSPORT=capture node src/mail/server.js >e2e/out/mail.log 2>&1 </dev/null &
    mailpid=$!; sleep 1
  }
  sleep 2
  for w in $widths; do startmail; node scripts/e2e-matrix.mjs mock "$w"; done
  [ -n "${mailpid:-}" ] && kill "$mailpid" 2>/dev/null || true
else
  export U=http://127.0.0.1:${API_PORT:-3008}
  for w in $widths; do
    GGO_SERVE_ENV=${GGO_SERVE_ENV:-test} GGO_TEST_API_PORT=${API_PORT:-3008} bash scripts/test-env.sh serve
    node scripts/e2e-matrix.mjs real "$w"
  done
fi
