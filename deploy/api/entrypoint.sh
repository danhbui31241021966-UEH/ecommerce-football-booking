#!/bin/sh
# Đọc bí mật từ file (biến NAME_FILE → NAME) rồi chạy lệnh. Giá trị chỉ nằm trong môi trường của tiến trình này,
# không có trong cấu hình container (docker inspect) và không in ra log. Lỗi chỉ nêu tên biến.
set -eu
for name in DB_PASSWORD SESSION_SECRET ADMIN_PASSWORD SEPAY_API_KEY MAIL_TOKEN_SECRET SMTP_USER SMTP_PASS; do
  eval "file=\${${name}_FILE:-}"
  [ -n "$file" ] || continue
  [ -r "$file" ] || { echo "không đọc được file của ${name}_FILE" >&2; exit 1; }
  value=$(cat "$file")
  export "$name=$value"
done
exec "$@"
