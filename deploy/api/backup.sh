#!/bin/sh
# Sao lưu định kỳ ngay trong container ggo-backup (không cron trên máy chủ): mysqldump nén gzip vào volume ggo-backups,
# giữ BACKUP_KEEP bản gần nhất. Mật khẩu đọc từ file, không in ra. Mỗi lượt đúng một dòng log.
set -u
DB_HOST=${DB_HOST:-ggo-db}; DB_USER=${DB_USER:-ggo}; DB_NAME=${DB_NAME:-football_booking}
EVERY=${BACKUP_EVERY_HOURS:-6}; KEEP=${BACKUP_KEEP:-14}; DIR=${BACKUP_DIR:-/backups}
MYSQL_PWD=$(cat "$DB_PASSWORD_FILE"); export MYSQL_PWD
one() {
  f="$DIR/ggo-$(date +%Y%m%d-%H%M%S).sql.gz"
  if mysqldump -h "$DB_HOST" -u "$DB_USER" --single-transaction --routines --no-tablespaces --default-character-set=utf8mb4 "$DB_NAME" 2>/tmp/err | gzip -9 > "$f.part" && [ -s "$f.part" ] && ! grep -q . /tmp/err; then
    mv "$f.part" "$f"
    ls -1t "$DIR"/ggo-*.sql.gz | tail -n +$((KEEP + 1)) | xargs -r rm -f
    echo "sao lưu xong: $(basename "$f") $(wc -c < "$f") byte, còn $(ls -1 "$DIR"/ggo-*.sql.gz | wc -l) bản"
  else
    rm -f "$f.part"; echo "sao lưu LỖI: $(head -c 200 /tmp/err)"
  fi
}
[ "${1:-}" = once ] && { one; exit 0; }
until mysqladmin ping -h "$DB_HOST" -u "$DB_USER" --silent 2>/dev/null; do sleep 5; done
while true; do one; sleep $((EVERY * 3600)); done
