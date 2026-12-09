#!/usr/bin/env bash
# Bản thử backend thật (Express + MySQL, NODE_ENV=production) trên VPS, chỉ nghe loopback. Chạy từ máy dev, mọi bước lặp lại được.
# Chỉ đụng vật tên ggo-db, ggo-api, ggo-backup, ggo-restore-test, mạng ggo-net, volume ggo-db-data và ggo-backups, image ggo-api:<commit>,
# thư mục /opt/ggo-api. KHÔNG đụng Traefik, ggo-static, ggo-mail hay dự án khác; không publish cổng ra Internet.
#   bash scripts/vps.sh preflight      kiểm cổng/tên chưa ai dùng
#   bash scripts/vps.sh secrets        sinh bí mật trên VPS nếu chưa có (không ghi đè, không in)
#   bash scripts/vps.sh build          git archive HEAD (cây phải sạch) → /opt/ggo-api/src-<commit> → docker build ggo-api:<commit>
#   bash scripts/vps.sh db             mạng + ggo-db (volume ggo-db-data, không publish cổng)
#   bash scripts/vps.sh init           khởi tạo LẦN ĐẦU (schema + dữ liệu mẫu + mật khẩu quản trị); từ chối nếu DB đã có bảng
#   [GGO_MAIL=1] bash scripts/vps.sh api   GGO_MAIL=1 mount chỉ đọc /opt/ggo-mail (cùng bí mật SMTP/token với ggo-mail); biến MAIL_* khác đặt trong /opt/ggo-api/api.env
#   bash scripts/vps.sh migrate        nâng schema DB đang có dữ liệu tới bản mã cần (GGO_MIGRATE_ARGS=--status chỉ liệt kê)
#   bash scripts/vps.sh upgrade        backup-now + migrate + api (cập nhật bản mới lên DB đang chạy)
#   [GGO_MAIL=1] [GGO_TRAEFIK=1] [GGO_DRY_RUN=1] bash scripts/vps.sh api   (thay) ggo-api bằng image của commit hiện tại, publish 127.0.0.1:$GGO_API_PORT; dữ liệu không đổi
#   bash scripts/vps.sh backup         ggo-backup (mysqldump mỗi 6 giờ trong container, giữ 14 bản)
#   bash scripts/vps.sh backup-now     một bản sao lưu ngay
#   bash scripts/vps.sh restore-test   phục hồi bản mới nhất vào MySQL dùng một lần rồi so số dòng từng bảng với DB đang chạy
#   bash scripts/vps.sh tunnel         SSH tunnel 127.0.0.1:$GGO_LOCAL_PORT → ggo-api (nền)
#   bash scripts/vps.sh status | stats | logs
#   bash scripts/vps.sh down           gỡ container + mạng, GIỮ volume, bí mật, image (đưa lên lại bằng db/api/backup)
#   GGO_CONFIRM_RESET=yes bash scripts/vps.sh reset-data   sao lưu rồi bỏ DỮ LIỆU và khởi tạo lại; giữ bí mật, api.env, sao lưu, image; ggo-api lên lại với cờ cũ
#   GGO_CONFIRM_RESTORE=yes [GGO_RESTORE_FILE=ggo-<...>.sql.gz] bash scripts/vps.sh restore   phục hồi ĐÈ từ bản sao lưu (mặc định mới nhất), sao lưu bản hiện tại trước
#   GGO_NAME=ggo-test-<tên> GGO_API_PORT=<cổng> bash scripts/vps.sh <lệnh>   bản diễn tập song song: mọi tên đổi theo tiền tố, không mail, không Traefik
#   GGO_CONFIRM_PURGE=yes bash scripts/vps.sh purge   gỡ SẠCH kể cả volume dữ liệu, bí mật, thư mục, image
set -euo pipefail
cd "$(dirname "$0")/.."
VPS=${GGO_VPS:-root@srv1741374.hstgr.cloud}
SSH="ssh -o BatchMode=yes -o ConnectTimeout=15 $VPS"
# GGO_NAME: bản diễn tập song song, mọi tên (container, mạng, volume, image, thư mục) đổi theo tiền tố này để không thể trúng bản thử.
# Mặc định "ggo" = bản thử (ggo-db, ggo-api, ...). Tiền tố khác phải dạng ggo-test-<tên>, cổng phải đặt riêng (GGO_API_PORT), và lệnh tunnel/preflight/purge chỉ chạm tên mang tiền tố đó.
P=${GGO_NAME:-ggo}
[[ "$P" == ggo || "$P" =~ ^ggo-test-[a-z0-9]+(-[a-z0-9]+)*$ ]] || { echo "GGO_NAME phải là ggo hoặc ggo-test-<tên>"; exit 2; }
if [ "$P" != ggo ] && [ -z "${GGO_API_PORT:-}" ]; then echo "bản diễn tập $P phải đặt GGO_API_PORT riêng (không dùng 3340 của bản thử)"; exit 2; fi
if [ "$P" != ggo ] && { [ "${GGO_MAIL:-}" = 1 ] || [ "${GGO_TRAEFIK:-}" = 1 ]; }; then echo "bản diễn tập $P không được bật mail thật hay nhãn Traefik"; exit 2; fi
NET=$P-net DB=$P-db API=$P-api BAK=$P-backup RT=$P-restore-test
VOL_DB=$P-db-data VOL_BAK=$P-backups
IMG_REPO=$P-api
BASE=/opt/$P-api SECRETS=/opt/$P-api/secrets CONF=/opt/$P-api/conf
[ "$P" = ggo ] || { BASE=/opt/$P SECRETS=/opt/$P/secrets CONF=/opt/$P/conf; }
PORT=${GGO_API_PORT:-3340} LOCAL=${GGO_LOCAL_PORT:-3040}
MYSQL_IMAGE=mysql:8.0
DB_NAME=football_booking DB_USER=ggo
MEM_DB=512m MEM_API=384m MEM_BAK=96m
exec </dev/null

commit() { git rev-parse --short=7 HEAD; }
img() { echo "$IMG_REPO:$(commit)"; }
remote() { $SSH bash -s; } # script đọc từ stdin của lệnh gọi

api_script() {
  local host=${GGO_PUBLIC_HOST:-ggo.srv1741374.hstgr.cloud} MAILARG="" LABELARG="" bt='`'
  [ "${GGO_MAIL:-}" = 1 ] && MAILARG='ARGS+=(-v /opt/ggo-mail:/run/ggo-mail:ro)'
  if [ "${GGO_TRAEFIK:-}" = 1 ]; then
    LABELARG="ARGS+=(--label traefik.enable=true --label 'traefik.http.routers.ggo-api.rule=Host(${bt}${host}${bt})' --label traefik.http.routers.ggo-api.entrypoints=websecure --label traefik.http.routers.ggo-api.tls.certresolver=letsencrypt --label traefik.http.routers.ggo-api.priority=50 --label traefik.http.services.ggo-api.loadbalancer.server.port=3000)"
  fi
  cat <<R
set -e
docker image inspect $(img) >/dev/null
ARGS=(-d --name $API --network $NET --restart unless-stopped --memory $MEM_API --pids-limit 200
  --read-only --tmpfs /tmp:rw,size=16m --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:$PORT:3000
  --health-interval 3s --health-timeout 3s --health-retries 3 --health-start-period 2s
  -v $SECRETS/db-password:/run/ggo-api/db-password:ro -v $SECRETS/session-secret:/run/ggo-api/session-secret:ro
  -e DB_HOST=$DB -e DB_USER=$DB_USER -e DB_NAME=$DB_NAME -e DB_PASSWORD_FILE=/run/ggo-api/db-password -e SESSION_SECRET_FILE=/run/ggo-api/session-secret
  -e SAMPLE_REFRESH=true)
[ -f $BASE/api.env ] && ARGS+=(--env-file $BASE/api.env)
$MAILARG
$LABELARG
docker rm -f $API >/dev/null 2>&1 || true
T0=\$(date +%s.%N)
docker run "\${ARGS[@]}" $(img) >/dev/null
for i in \$(seq 1 240); do s=\$(docker inspect -f '{{.State.Health.Status}}' $API); [ "\$s" = healthy ] && break; [ "\$s" = unhealthy ] && break; sleep 0.25; done
T1=\$(date +%s.%N)
docker inspect -f '$API {{.Config.Image}} {{.State.Health.Status}}' $API
echo "từ docker run tới \$s: \$(awk "BEGIN {printf \"%.1f\", \$T1 - \$T0}") giây"
R
}

detect_flags() {
# Cờ của ggo-api đang chạy: có mount /run/ggo-mail thì bật mail, có nhãn traefik.enable thì bật Traefik (đặt biến môi trường thì theo biến).
if $SSH "docker inspect $API >/dev/null 2>&1"; then
  [ -n "${GGO_MAIL:-}" ] || { $SSH "docker inspect -f '{{range .Mounts}}{{.Destination}} {{end}}' $API" | grep -q '/run/ggo-mail' && GGO_MAIL=1 || GGO_MAIL=0; }
  [ -n "${GGO_TRAEFIK:-}" ] || { $SSH "docker inspect -f '{{index .Config.Labels \"traefik.enable\"}}' $API" | grep -qx true && GGO_TRAEFIK=1 || GGO_TRAEFIK=0; }
fi

}

case "${1:-}" in
preflight)
  $SSH "ss -ltn | awk '{print \$4}' | grep -E ':$PORT\$' && echo 'CỔNG $PORT ĐÃ CÓ NGƯỜI DÙNG' || echo 'cổng $PORT trống'; docker ps -a --format '{{.Names}}' | grep -xE '$DB|$API|$BAK|$RT' && echo 'TÊN ĐÃ CÓ' || echo 'tên ggo-db/api/backup chưa có'"
  ;;
secrets)
  remote <<R
set -e
umask 077
mkdir -p $SECRETS $CONF
for f in db-password db-root-password session-secret admin-password; do
  if [ -e $SECRETS/\$f ]; then echo "đã có \$f (giữ nguyên)"; continue; fi
  case \$f in admin-password) openssl rand -base64 24 | tr -d '/+=\n' | head -c 24 > $SECRETS/\$f ;; session-secret) openssl rand -hex 32 | tr -d '\n' > $SECRETS/\$f ;; *) openssl rand -hex 24 | tr -d '\n' > $SECRETS/\$f ;; esac
  echo "đã sinh \$f"
done
chown -R 1000:1000 $SECRETS
chmod 700 $SECRETS; chmod 600 $SECRETS/*
ls -l $SECRETS | awk '{print \$1, \$3, \$9}'
R
  ;;
build)
  [ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "cây có thay đổi chưa commit; commit trước để tag theo commit có nghĩa"; exit 1; }
  C=$(commit)
  git archive --format=tar HEAD | $SSH "set -e; mkdir -p $BASE/src-$C $CONF; tar xf - -C $BASE/src-$C; cp $BASE/src-$C/deploy/api/mysql.cnf $CONF/mysql.cnf; cp $BASE/src-$C/deploy/api/backup.sh $CONF/backup.sh; chmod 644 $CONF/mysql.cnf; chmod 755 $CONF/backup.sh"
  $SSH "cd $BASE/src-$C && docker build -q -f deploy/api/Dockerfile -t $IMG_REPO:$C . && docker image ls $IMG_REPO:$C --format '{{.Repository}}:{{.Tag}} {{.Size}}'"
  ;;
db)
  remote <<R
set -e
docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
docker volume inspect $VOL_DB >/dev/null 2>&1 || docker volume create $VOL_DB >/dev/null
if docker inspect $DB >/dev/null 2>&1; then echo "$DB đã có (giữ nguyên)"; else
docker run -d --name $DB --network $NET --restart unless-stopped --memory $MEM_DB --pids-limit 300 \
  -v $VOL_DB:/var/lib/mysql -v $CONF/mysql.cnf:/etc/mysql/conf.d/ggo.cnf:ro \
  -v $SECRETS/db-password:/run/ggo/db-password:ro -v $SECRETS/db-root-password:/run/ggo/db-root-password:ro \
  -e MYSQL_ROOT_PASSWORD_FILE=/run/ggo/db-root-password -e MYSQL_DATABASE=$DB_NAME -e MYSQL_USER=$DB_USER -e MYSQL_PASSWORD_FILE=/run/ggo/db-password \
  --health-cmd 'mysqladmin ping -h127.0.0.1 --silent' --health-interval 10s --health-timeout 5s --health-retries 12 --health-start-period 30s \
  $MYSQL_IMAGE >/dev/null
fi
for i in \$(seq 1 60); do [ "\$(docker inspect -f '{{.State.Health.Status}}' $DB)" = healthy ] && break; sleep 3; done
docker inspect -f '$DB {{.State.Health.Status}}' $DB
R
  ;;
init)
  $SSH "docker run --rm --network $NET --cap-drop ALL --security-opt no-new-privileges \
    -v $SECRETS/db-password:/run/ggo-api/db-password:ro -v $SECRETS/session-secret:/run/ggo-api/session-secret:ro -v $SECRETS/admin-password:/run/ggo-api/admin-password:ro \
    -e DB_HOST=$DB -e DB_USER=$DB_USER -e DB_NAME=$DB_NAME -e DB_PASSWORD_FILE=/run/ggo-api/db-password -e SESSION_SECRET_FILE=/run/ggo-api/session-secret -e ADMIN_PASSWORD_FILE=/run/ggo-api/admin-password \
    $(img) node scripts/vps-init.js"
  ;;
api)
  # GGO_TRAEFIK=1: ggo-api có nhãn Traefik (nhận web công khai; chỉ NGƯỜI PHỤ TRÁCH chạy). Không đặt: không nhãn, web vẫn do ggo-static (mock) phục vụ,
  # ggo-api chỉ ở loopback. Đây cũng là cách lùi về mock mà giữ ggo-api. GGO_DRY_RUN=1: in kịch bản sẽ chạy trên VPS, không chạy.
  # GGO_MAIL=1: mount chỉ đọc /opt/ggo-mail (bí mật SMTP/token dùng chung với ggo-mail); biến MAIL_* khác ở /opt/ggo-api/api.env.
  if [ "${GGO_DRY_RUN:-}" = 1 ]; then api_script; else api_script | $SSH bash -s; fi
  ;;
migrate)
  $SSH "docker run --rm --network $NET --cap-drop ALL --security-opt no-new-privileges \
    -v $SECRETS/db-password:/run/ggo-api/db-password:ro -v $SECRETS/session-secret:/run/ggo-api/session-secret:ro \
    -e DB_HOST=$DB -e DB_USER=$DB_USER -e DB_NAME=$DB_NAME -e DB_PASSWORD_FILE=/run/ggo-api/db-password -e SESSION_SECRET_FILE=/run/ggo-api/session-secret \
    $(img) node scripts/db-migrate.js ${GGO_MIGRATE_ARGS:-}"
  ;;
upgrade)
  # Cập nhật bản mới lên DB đang có dữ liệu: sao lưu trước, nâng schema (chỉ thêm, chạy lại không đổi gì), rồi thay ggo-api. Cần đã build commit này.
  bash "$0" backup-now
  bash "$0" migrate
  bash "$0" api
  ;;
backup)
  remote <<R
set -e
docker volume inspect $VOL_BAK >/dev/null 2>&1 || docker volume create $VOL_BAK >/dev/null
docker rm -f $BAK >/dev/null 2>&1 || true
docker run -d --name $BAK --network $NET --restart unless-stopped --memory $MEM_BAK --cap-drop ALL --cap-add DAC_OVERRIDE --security-opt no-new-privileges \
  -v $VOL_BAK:/backups -v $CONF/backup.sh:/usr/local/bin/ggo-backup:ro -v $SECRETS/db-password:/run/ggo/db-password:ro \
  -e DB_HOST=$DB -e DB_USER=$DB_USER -e DB_NAME=$DB_NAME -e DB_PASSWORD_FILE=/run/ggo/db-password \
  --entrypoint /bin/sh $MYSQL_IMAGE /usr/local/bin/ggo-backup >/dev/null
sleep 8; docker logs --tail 3 $BAK
R
  ;;
backup-now)
  $SSH "docker exec $BAK /bin/sh /usr/local/bin/ggo-backup once"
  ;;
restore-test)
  remote <<R
set -e
docker rm -f $RT >/dev/null 2>&1 || true
PW=\$(openssl rand -hex 12)
docker run -d --name $RT --memory 512m --tmpfs /var/lib/mysql:rw,size=512m -e MYSQL_ROOT_PASSWORD=\$PW -e MYSQL_DATABASE=$DB_NAME $MYSQL_IMAGE --performance_schema=OFF --innodb_buffer_pool_size=64M >/dev/null
trap 'docker rm -f -v $RT >/dev/null 2>&1' EXIT
for i in \$(seq 1 60); do docker exec $RT mysql -uroot -p\$PW -e 'select 1' >/dev/null 2>&1 && break; sleep 2; done
docker exec $BAK /bin/sh /usr/local/bin/ggo-backup once
F=\$(docker exec $BAK sh -c 'ls -1t /backups/ggo-*.sql.gz | head -1')
echo "phục hồi \$F vào $RT"
docker exec $BAK zcat "\$F" | docker exec -i $RT mysql -uroot -p\$PW --default-character-set=utf8mb4 $DB_NAME
counts() { # counts <container> <user> <password>
  docker exec \$1 sh -c "export MYSQL_PWD='\$3'; for t in \\\$(mysql -N -u\$2 -e \"select table_name from information_schema.tables where table_schema='$DB_NAME' and table_name <> 'sessions' order by 1\"); do echo \"\\\$t \\\$(mysql -N -u\$2 $DB_NAME -e \"select count(*) from \\\\\\\`\\\$t\\\\\\\`\")\"; done"
}
counts $RT root \$PW > /tmp/ggo-rt-restored.txt
counts $DB $DB_USER "\$(cat $SECRETS/db-password)" > /tmp/ggo-rt-live.txt
wc -l /tmp/ggo-rt-live.txt | awk '{print "số bảng đang chạy:", \$1}'
if diff /tmp/ggo-rt-live.txt /tmp/ggo-rt-restored.txt >/dev/null; then echo "KHỚP: số dòng mọi bảng (trừ sessions) bằng nhau"; awk '{s+=\$2} END {print "tổng dòng:", s}' /tmp/ggo-rt-restored.txt; else echo "KHÁC:"; diff /tmp/ggo-rt-live.txt /tmp/ggo-rt-restored.txt || true; fi
rm -f /tmp/ggo-rt-live.txt /tmp/ggo-rt-restored.txt
R
  ;;
reset-data)
  # Khởi tạo lại DỮ LIỆU trước giờ mở thật: sao lưu, rồi bỏ DB (volume) và dựng lại + init. GIỮ bí mật (mật khẩu quản trị cũ vẫn dùng được),
  # api.env, volume sao lưu, image. ggo-api lên lại với cờ đang dùng (mail, Traefik) đọc từ container hiện tại. Không đụng gì khác. Cần đã build commit này.
  [ "${GGO_CONFIRM_RESET:-}" = yes ] || { echo "bỏ toàn bộ dữ liệu của $DB (có sao lưu trước); đặt GGO_CONFIRM_RESET=yes nếu chắc chắn"; exit 1; }
  $SSH "docker image inspect $(img) >/dev/null 2>&1 && docker inspect $DB >/dev/null 2>&1 && test -s $SECRETS/db-password && test -s $SECRETS/admin-password" || { echo "thiếu image $(img), container $DB hoặc bí mật: chưa đổi gì"; exit 1; }
  detect_flags
  export GGO_MAIL GGO_TRAEFIK
  echo "cờ ggo-api sẽ dựng lại: mail=${GGO_MAIL:-0} traefik=${GGO_TRAEFIK:-0}"
  $SSH "docker rm -f $API >/dev/null 2>&1 || true"     # dừng ghi trước khi sao lưu: sao lưu không bỏ sót gì
  OUT=$(bash "$0" backup-now)
  echo "$OUT"
  echo "$OUT" | grep -q '^sao lưu xong' || { echo "sao lưu KHÔNG thành công: dừng, DB chưa bị đụng (ggo-api đang tắt; dựng lại bằng: bash scripts/vps.sh api)"; exit 1; }
  $SSH "docker rm -f -v $DB >/dev/null && docker volume rm $VOL_DB >/dev/null && echo 'đã bỏ DB và volume dữ liệu (sao lưu, bí mật, api.env, image còn nguyên)'"
  bash "$0" db
  bash "$0" init
  bash "$0" api
  ;;
restore)
  # Phục hồi ĐÈ lên DB đang chạy từ một bản sao lưu (mặc định bản mới nhất; GGO_RESTORE_FILE=ggo-<...>.sql.gz để chọn). Mất mọi thay đổi sau thời điểm bản đó.
  # Sao lưu bản hiện tại trước (để lùi được), dừng ggo-api, nạp đè (dump có DROP TABLE từng bảng), migrate nếu dump cũ hơn mã, dựng lại ggo-api với cờ đang dùng.
  [ "${GGO_CONFIRM_RESTORE:-}" = yes ] || { echo "ghi đè dữ liệu $DB bằng bản sao lưu; đặt GGO_CONFIRM_RESTORE=yes nếu chắc chắn"; exit 1; }
  F=${GGO_RESTORE_FILE:-$($SSH "docker exec $BAK sh -c 'ls -1t /backups/ggo-*.sql.gz | head -1'" | xargs -r basename)}
  [[ "$F" =~ ^ggo-[0-9]{8}-[0-9]{6}\.sql\.gz$ ]] || { echo "tên bản sao lưu không hợp lệ: '$F'"; exit 1; }
  $SSH "docker exec $BAK test -s /backups/$F && docker image inspect $(img) >/dev/null" || { echo "không thấy /backups/$F trong $BAK hoặc chưa build $(img): chưa đổi gì"; exit 1; }
  detect_flags; export GGO_MAIL GGO_TRAEFIK
  echo "phục hồi từ $F; cờ ggo-api: mail=${GGO_MAIL:-0} traefik=${GGO_TRAEFIK:-0}"
  $SSH "docker rm -f $API >/dev/null 2>&1 || true"
  OUT=$(bash "$0" backup-now); echo "$OUT"
  echo "$OUT" | grep -q '^sao lưu xong' || { echo "không sao lưu được bản hiện tại: dừng, DB chưa bị đụng (dựng lại ggo-api: bash scripts/vps.sh api)"; exit 1; }
  $SSH "docker exec $BAK zcat /backups/$F | docker exec -i $DB sh -c 'mysql -u$DB_USER -p\"\$(cat /run/ggo/db-password)\" --default-character-set=utf8mb4 $DB_NAME'"
  echo "đã nạp $F"
  bash "$0" migrate
  bash "$0" api
  ;;
tunnel)
  if lsof -nP -iTCP:"$LOCAL" -sTCP:LISTEN >/dev/null 2>&1; then echo "cổng $LOCAL đã có người nghe"; exit 1; fi
  ssh -o BatchMode=yes -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$LOCAL:127.0.0.1:$PORT" "$VPS" </dev/null >/dev/null 2>&1
  echo "http://127.0.0.1:$LOCAL (tunnel tới $API; dừng bằng: pkill -f 'ssh .*-L 127.0.0.1:$LOCAL:')"
  ;;
status)
  $SSH "docker ps -a --filter name=^/$DB\$ --filter name=^/$API\$ --filter name=^/$BAK\$ --format '{{.Names}} {{.Image}} {{.Status}} {{.Ports}}'; docker network ls --filter name=^$NET\$ --format 'net {{.Name}}'; docker volume ls --format 'vol {{.Name}}' | grep -xE 'vol ($VOL_DB|$VOL_BAK)'; docker image ls $IMG_REPO --format 'img {{.Repository}}:{{.Tag}} {{.Size}}'; ls -l $SECRETS 2>/dev/null | awk 'NR>1 {print \"secret\", \$1, \$3, \$9}'; ls $BASE"
  ;;
stats)
  $SSH "docker stats --no-stream --format '{{.Name}} RAM {{.MemUsage}} CPU {{.CPUPerc}}' $DB $API $BAK"
  ;;
logs)
  $SSH "docker logs --tail 40 ${2:-$API}"
  ;;
down)
  $SSH "docker rm -f $API $BAK $RT $DB >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; echo 'đã gỡ container và mạng; volume, bí mật, image còn nguyên'"
  ;;
purge)
  [ "${GGO_CONFIRM_PURGE:-}" = yes ] || { echo "xóa SẠCH cả dữ liệu; đặt GGO_CONFIRM_PURGE=yes nếu chắc chắn"; exit 1; }
  $SSH "docker rm -f -v $API $BAK $RT $DB >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; docker volume rm $VOL_DB $VOL_BAK >/dev/null 2>&1; docker image ls $IMG_REPO -q | xargs -r docker rmi >/dev/null 2>&1; rm -rf $BASE; echo 'đã gỡ sạch bản thử (volume dữ liệu, sao lưu, bí mật, image, thư mục)'"
  ;;
*) sed -n 2,20p "$0"; exit 2 ;;
esac
