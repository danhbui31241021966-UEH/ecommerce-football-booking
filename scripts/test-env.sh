#!/usr/bin/env bash
# MySQL dùng một lần trên VPS cho npm test / e2e trên backend thật. Chỉ đụng đúng tên của bản mình (mặc định ggo-test-mysql/-api/-net).
#   Hai người dùng cùng lúc: mỗi người đặt GGO_TEST_NAME=<tên> (ra ggo-test-<tên>-mysql/-api/-net) cùng bộ cổng riêng
#   (GGO_TEST_VPS_DB_PORT, GGO_TEST_VPS_API_PORT, GGO_TEST_DB_PORT, GGO_TEST_API_PORT); down và status chỉ đụng bản của mình.
#   scripts/test-env.sh up      dựng ggo-test-mysql (bind 127.0.0.1 trên VPS) + SSH tunnel local; ghi e2e/out/test-env.env (mật khẩu ngẫu nhiên, đã ignore)
#   scripts/test-env.sh api     container ggo-test-api (node) cùng mạng với MySQL, chép mã nguồn hiện tại + npm ci
#   scripts/test-env.sh test [tests/x.test.js ...]   chạy npm test trong ggo-test-api
#   scripts/test-env.sh serve   (GGO_SERVE_ENV_FILE=<tệp KEY=VALUE> thêm biến môi trường cho Express; GGO_SERVE_DEV=false tắt công cụ dev; giới hạn đăng nhập mặc định được nới tới 100000 để e2e chạy, đặt GGO_SERVE_AUTH_IP_LIMIT / GGO_SERVE_AUTH_FAILED_LIMIT để thử ngưỡng thật; NODE_ENV mặc định development) nạp lại schema + dữ liệu mẫu, chạy Express trong ggo-test-api, tunnel HTTP về máy
#   scripts/test-env.sh down    dọn sạch: tunnel, container, mạng ggo-test-*; xóa tệp env
#   scripts/test-env.sh status
set -euo pipefail
cd "$(dirname "$0")/.."
VPS=${GGO_TEST_VPS:-root@srv1741374.hstgr.cloud}
SSH="ssh -o BatchMode=yes -o ConnectTimeout=15 $VPS"
NAME=${GGO_TEST_NAME:-}
case "$NAME" in *[!a-z0-9]*) echo 'GGO_TEST_NAME chỉ gồm a-z và 0-9'; exit 2 ;; esac
P=ggo-test${NAME:+-$NAME}
NET=$P-net MYSQL=$P-mysql API=$P-api
VPS_DB_PORT=${GGO_TEST_VPS_DB_PORT:-3307} LOCAL_DB_PORT=${GGO_TEST_DB_PORT:-33307}
VPS_API_PORT=${GGO_TEST_VPS_API_PORT:-3308} LOCAL_API_PORT=${GGO_TEST_API_PORT:-3009}
ENVF=e2e/out/test-env${NAME:+-$NAME}.env
PIDS=e2e/out/test-env${NAME:+-$NAME}.pids
mkdir -p e2e/out
exec </dev/null # ssh không được đọc stdin của shell gọi (treo khi chạy từ công cụ không có tty)

tunnel() { # tunnel <local> <remote>
  local l=$1 r=$2
  if lsof -nP -iTCP:"$l" -sTCP:LISTEN >/dev/null 2>&1; then echo "cổng $l đã có người nghe; chạy down trước"; return 1; fi
  ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$l:127.0.0.1:$r" "$VPS" </dev/null >/dev/null 2>&1
  pgrep -f "ssh .*-L 127.0.0.1:$l:127.0.0.1:$r" | head -1 >> $PIDS
}

case "${1:-}" in
up)
  [ -f $ENVF ] && { echo "đã có $ENVF; chạy down trước"; exit 1; }
  PW=$(openssl rand -hex 16); SS=$(openssl rand -hex 32)
  $SSH "docker network create $NET >/dev/null && docker run -d --name $MYSQL --network $NET --tmpfs /var/lib/mysql:rw,size=1g \
    -p 127.0.0.1:$VPS_DB_PORT:3306 -e MYSQL_ROOT_PASSWORD=$PW -e MYSQL_DATABASE=football_booking --memory 1g --restart no mysql:8.0 \
    --character-set-server=utf8mb4 --skip-log-bin >/dev/null"
  : > $PIDS
  ( umask 077; cat > $ENVF <<E
DB_HOST=127.0.0.1
DB_PORT=$LOCAL_DB_PORT
DB_USER=root
DB_PASSWORD=$PW
DB_NAME=football_booking
SESSION_SECRET=$SS
NODE_ENV=development
E
  )
  echo -n "chờ MySQL"
  for i in $(seq 1 90); do $SSH "docker exec $MYSQL mysql -uroot -p$PW -e 'select 1'" >/dev/null 2>&1 && break; echo -n .; sleep 2; done; echo
  tunnel $LOCAL_DB_PORT $VPS_DB_PORT
  echo "xong (MySQL qua tunnel 127.0.0.1:$LOCAL_DB_PORT, thông tin ở $ENVF)"
  ;;
api)
  [ -f $ENVF ] || { echo "chạy up trước"; exit 1; }
  . $ENVF
  $SSH "docker rm -f $API >/dev/null 2>&1; docker run -d --name $API --network $NET -p 127.0.0.1:$VPS_API_PORT:3000 --memory 768m --restart no \
    -e PORT=3000 -e HOST=0.0.0.0 -e NODE_ENV=development -e DB_HOST=$MYSQL -e DB_PORT=3306 -e DB_USER=root -e DB_PASSWORD=$DB_PASSWORD \
    -e SESSION_SECRET=$SESSION_SECRET -e DB_NAME=football_booking -w /app node:24-bookworm-slim sleep infinity >/dev/null"
  COPYFILE_DISABLE=1 tar --exclude=node_modules --exclude=.git --exclude=e2e --exclude=docs --exclude=.env -czf - . | $SSH "docker exec -i $API tar xzf - -C /app"
  $SSH "docker exec $API npm ci --omit=dev --no-audit --no-fund" | tail -2
  echo "sẵn sàng: test | serve"
  ;;
test)
  shift; $SSH "docker exec $API npm test -- $*"
  ;;
serve)
  # GGO_SERVE_ENV_FILE=<tệp cục bộ KEY=VALUE>: biến thêm (vd MAIL_*) chuyển qua stdin vào /tmp/serve.env (600) trong container, không nằm trên dòng lệnh.
  EXTRA=''
  if [ -n "${GGO_SERVE_ENV_FILE:-}" ]; then
    $SSH "docker exec -i $API sh -c 'umask 077; cat > /tmp/serve.env'" < "$GGO_SERVE_ENV_FILE"
    EXTRA='set -a; . /tmp/serve.env; set +a; '
  else
    $SSH "docker exec $API rm -f /tmp/serve.env"
  fi
  $SSH "docker exec -e GGO_SERVE_ENV=${GGO_SERVE_ENV:-development} -e GGO_SERVE_DEV=${GGO_SERVE_DEV:-true} -e AUTH_IP_LIMIT=${GGO_SERVE_AUTH_IP_LIMIT:-100000} -e AUTH_FAILED_LIMIT=${GGO_SERVE_AUTH_FAILED_LIMIT:-100000} $API sh -c '${EXTRA}if [ -f /tmp/api.pid ]; then kill \$(cat /tmp/api.pid) 2>/dev/null; fi; node scripts/db-init.js && node scripts/db-seed.js && (ENABLE_DEV_ROUTES=\$GGO_SERVE_DEV NODE_ENV=\$GGO_SERVE_ENV nohup node src/server.js >/tmp/api.log 2>&1 & echo \$! >/tmp/api.pid)'"
  for i in $(seq 1 30); do $SSH "docker exec $API node -e \"fetch('http://127.0.0.1:3000/api/meta').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" && break; sleep 1; done
  pgrep -f "ssh .*-L 127.0.0.1:$LOCAL_API_PORT:" >/dev/null || tunnel $LOCAL_API_PORT $VPS_API_PORT
  echo "Express: http://127.0.0.1:$LOCAL_API_PORT"
  ;;
down)
  if [ -f $PIDS ]; then while read -r p; do if [ -n "$p" ]; then kill "$p" 2>/dev/null || true; fi; done < $PIDS; rm -f $PIDS; fi
  $SSH "docker rm -f -v $API $MYSQL >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; docker ps -a --format '{{.Names}}' | grep -x -e $MYSQL -e $API || echo 'không còn container của bản $P'"
  rm -f $ENVF
  ;;
status)
  $SSH "docker ps -a --filter name=^/$MYSQL\$ --filter name=^/$API\$ --format '{{.Names}} {{.Status}} {{.Ports}}'; docker network ls --filter name=^$NET\$ --format 'net {{.Name}}'"
  lsof -nP -iTCP:$LOCAL_DB_PORT -iTCP:$LOCAL_API_PORT -sTCP:LISTEN 2>/dev/null || true
  ;;
*) sed -n 2,9p "$0"; exit 2 ;;
esac
