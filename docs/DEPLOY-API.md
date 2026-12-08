# Chạy backend thật (Express + MySQL) trên VPS

Bản thử: `NODE_ENV=production`, dữ liệu mẫu nạp một lần như dữ liệu đang vận hành, chỉ nghe `127.0.0.1` trên VPS (vào bằng SSH tunnel). Chưa nối Traefik; bước chuyển ở mục 5. Mọi bước là lệnh trong `scripts/vps.sh`, lặp lại được.

## 1. Có gì trên VPS

| Vật | Ghi chú |
|---|---|
| `ggo-db` (mysql:8.0) | volume `ggo-db-data`, chỉ nằm trong mạng `ggo-net`, **không publish cổng**, giới hạn RAM 512MB, cấu hình `deploy/api/mysql.cnf` |
| `ggo-api` (`ggo-api:<commit>`) | Express phục vụ cả file tĩnh lẫn API, user `node`, rootfs chỉ đọc, bỏ hết capability, RAM 384MB, publish `127.0.0.1:3340` (đổi bằng `GGO_API_PORT`) |
| `ggo-backup` (mysql:8.0) | mysqldump nén gzip mỗi 6 giờ vào volume `ggo-backups`, giữ 14 bản; chạy ngay trong container, không cron trên máy chủ |
| `ggo-net` | mạng docker riêng của GGO |
| `/opt/ggo-api/secrets/` | `db-password`, `db-root-password`, `session-secret`, `admin-password`: sinh trên VPS, quyền 600 (chủ uid 1000), không có trong repo, image hay log |
| `/opt/ggo-api/src-<commit>`, `/opt/ggo-api/conf` | mã nguồn từng bản build (cùng nếp `/opt/ggo-static/src-<commit>`) và cấu hình mysql/backup |
| `/opt/ggo-api/api.env` | (tùy chọn) biến cấu hình không bí mật, nạp bằng `--env-file`; chỗ cho biến mail sau này |

Bí mật vào container qua file đọc-chỉ (`*_FILE`, `deploy/api/entrypoint.sh`), nên `docker inspect` không thấy giá trị. Mật khẩu quản trị `admin@datsan.local` lấy từ `admin-password`, không phải mật khẩu mẫu; các tài khoản mẫu khác giữ mật khẩu mẫu công khai (và không bị khóa theo lượt sai, xem `src/middleware/auth-limit.js`).

Số đo (idle, VPS dùng chung 2 CPU / ~8GB): `ggo-db` ~125MB, `ggo-api` ~30MB, `ggo-backup` ~2MB. MySQL mặc định tốn ~770MB khi nghỉ; ở đây tắt `performance_schema` và để `innodb_buffer_pool_size=128M` (dữ liệu GGO nhỏ), nên đặt trần 512MB là thừa an toàn.

## 2. Deploy từ đầu

```bash
bash scripts/vps.sh preflight    # cổng/tên chưa ai dùng
bash scripts/vps.sh secrets      # sinh bí mật nếu chưa có (không ghi đè, không in)
bash scripts/vps.sh build        # cây git phải sạch; tag ggo-api:<commit>
bash scripts/vps.sh db
bash scripts/vps.sh init         # LẦN ĐẦU: schema + dữ liệu mẫu + mật khẩu quản trị
bash scripts/vps.sh api
bash scripts/vps.sh backup
bash scripts/vps.sh tunnel       # 127.0.0.1:3040 → ggo-api
node scripts/trial-proxy.mjs 3041 3040   # xem ghi chú dưới
```

`init` từ chối chạy khi DB đã có bất kỳ bảng nào, và image không chứa `db-init`/`db-seed`/`test`: không có đường nào để một lần deploy xóa dữ liệu người thật. Dữ liệu mẫu được giữ "sống" bởi tác vụ làm mới (`SAMPLE_REFRESH=true`, bật sẵn trong `vps.sh api`; xem README).

Ghi chú về tunnel: ở production cookie phiên là `Secure`, chỉ được đặt khi proxy phía trước báo `X-Forwarded-Proto: https`. Tunnel không phải proxy, nên khi vào thử phải đi qua `scripts/trial-proxy.mjs` (thêm đúng header đó, như Traefik sẽ làm). Dùng `U=http://127.0.0.1:3041`.

Cập nhật bản mới: commit, rồi `build` và `api` (dữ liệu nằm ở volume nên không đổi; `db`, `init` không chạy lại). Kiểm nhanh: `ADMIN_PASSWORD=... U=http://127.0.0.1:3041 node scripts/trial-check.mjs`.

## 3. Sao lưu và phục hồi

- `bash scripts/vps.sh backup-now`: một bản ngay. Bản nằm ở volume `ggo-backups` (`/backups/ggo-<UTC>.sql.gz`).
- `bash scripts/vps.sh restore-test`: lấy bản mới nhất, phục hồi vào MySQL dùng một lần (`ggo-restore-test`, tự xóa), so số dòng từng bảng (trừ `sessions`) với DB đang chạy, in KHỚP hoặc KHÁC.
- Phục hồi thật khi mất dữ liệu: dừng `ggo-api`, `zcat` bản sao lưu vào `ggo-db` (`docker exec -i ggo-db mysql -uroot -p… football_booking`), chạy lại `api`. Mật khẩu root nằm ở `/opt/ggo-api/secrets/db-root-password`.
- Giới hạn: bản sao lưu cùng VPS và cùng ổ đĩa với dữ liệu; chưa có bản ra ngoài máy.

## 4. Gỡ

- `bash scripts/vps.sh down`: gỡ container và mạng, **giữ** volume, bí mật, image (dựng lại bằng `db`, `api`, `backup`).
- `GGO_CONFIRM_PURGE=yes bash scripts/vps.sh purge`: gỡ **sạch** kể cả volume dữ liệu, sao lưu, bí mật, image, `/opt/ggo-api`. Không thể hoàn tác.

## 5. Bước chuyển sang Traefik (chưa áp dụng)

`ggo-static` và `ggo-mail` đang có router riêng cho `Host(\`ggo.srv1741374.hstgr.cloud\`)`. Traefik chạy ở mạng host nên chạm được IP của container trong `ggo-net`; không cần nối mạng nào của Traefik. Việc cần làm là tạo lại `ggo-api` với nhãn (nhãn không thêm được vào container đang chạy). Thêm vào `docker run` của `api` trong `scripts/vps.sh`:

```
--label traefik.enable=true
--label 'traefik.http.routers.ggo-api.rule=Host(`ggo.srv1741374.hstgr.cloud`)'
--label traefik.http.routers.ggo-api.entrypoints=websecure
--label traefik.http.routers.ggo-api.tls.certresolver=letsencrypt
--label traefik.http.routers.ggo-api.priority=50
--label traefik.http.services.ggo-api.loadbalancer.server.port=3000
```

Giải thích: `ggo-static` giữ priority mặc định (độ dài rule, 34), nên `priority=50` cho Express đứng trước; router `ggo-mail` ở 100 với `PathPrefix(/mail-api)` vẫn thắng cho `/mail-api`. Giữ `ggo-static` chạy để lùi về nhanh. Tên entrypoint và certresolver lấy theo nhãn của `ggo-static`; phần nhãn này **chưa được thử** (chưa đụng Traefik). Đặt `HOST` nghe trong container là `0.0.0.0` (đã có); app tin đúng một proxy (`trust proxy 1`), khớp một Traefik.

Sau khi chuyển, tắt tunnel/proxy thử, và nhớ `MAIL_ALLOWED_ORIGINS` của `ggo-mail` đã đúng host này.

## 6. Lùi về bản mock

Bỏ `ggo-api` khỏi đường đi: `docker rm -f ggo-api` (hoặc bỏ nhãn Traefik của nó); router `ggo` của `ggo-static` lại nhận mọi request. DB và sao lưu giữ nguyên (`ggo-db`, `ggo-backup` vẫn chạy hoặc `down` tùy ý). Không cần đụng `ggo-static`.

## 7. Mail

`ggo-api` tự gửi mail trong tiến trình (xác nhận email và 3 thư thông báo đặt sân), dùng lại `src/mail` (token, mẫu thư, giới hạn, SMTP); không gọi vòng qua `ggo-mail` hay trình duyệt, nên đổi máy hay đổi trình duyệt vẫn đúng. Trạng thái xác nhận nằm ở `users.email_verified_at`. `ggo-mail` và bản mock vẫn chạy như cũ (đường lùi).

Biến môi trường (tên và ý nghĩa ở `.env.example`): `MAIL_TRANSPORT=smtp`, `MAIL_TOKEN_SECRET`, `MAIL_PUBLIC_ORIGIN` (https, đúng host công khai), `SMTP_USER`, `SMTP_PASS`, tùy chọn `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `MAIL_IP_VERIFY_LIMIT`, `MAIL_DAILY_LIMIT`, `MAIL_DAILY_VERIFY_LIMIT`. Bí mật đọc từ file bằng `MAIL_TOKEN_SECRET_FILE`, `SMTP_USER_FILE`, `SMTP_PASS_FILE`, mount chỉ đọc đúng tệp cần dùng (dùng chung nguồn `/opt/ggo-mail/*` được, đừng sao chép). Không đặt `MAIL_TRANSPORT` thì mail tắt (đăng ký không đòi email).

Hành vi vận hành cần biết: thư gửi qua hàng đợi trong RAM (tối đa 200, 5 kết nối SMTP song song), nên yêu cầu của người dùng trả lời ngay; SMTP hỏng thì thao tác đặt sân vẫn thành công, lỗi chỉ hiện trong log dạng `mail: send_failed code=...` (không có token hay mật khẩu), và lúc khởi động có dòng `mail: SMTP sẵn sàng` hoặc `mail: SMTP không dùng được code=...`. Khởi động lại server thì thư đang xếp hàng mất (thông báo trong web vẫn còn). Giới hạn đếm trong RAM nên cũng về 0 khi khởi động lại.

Cấp bí mật cho `ggo-api`: `ggo-mail` đọc bí mật từ `/opt/ggo-mail/{smtp-user,smtp-pass,token-secret}` (chmod 600, uid 1000, mount chỉ đọc vào `/run/ggo-mail`, biến `*_FILE`). `ggo-api` đọc cùng các tệp đó, không sao chép: `GGO_MAIL=1 bash scripts/vps.sh api` mount chỉ đọc `/opt/ggo-mail`, và chính `src/mail/config.js` đọc `MAIL_TOKEN_SECRET_FILE`, `SMTP_USER_FILE`, `SMTP_PASS_FILE` (entrypoint không được đọc hộ các biến này: đặt cả `X` lẫn `X_FILE` là lỗi). Biến không bí mật đặt trong `/opt/ggo-api/api.env` (nạp bằng `--env-file`), ví dụ:

```
MAIL_TRANSPORT=smtp
MAIL_PUBLIC_ORIGIN=https://ggo.srv1741374.hstgr.cloud
MAIL_TOKEN_SECRET_FILE=/run/ggo-mail/token-secret
SMTP_USER_FILE=/run/ggo-mail/smtp-user
SMTP_PASS_FILE=/run/ggo-mail/smtp-pass
# tùy chọn: SMTP_HOST, SMTP_PORT, MAIL_FROM, MAIL_IP_VERIFY_LIMIT, MAIL_DAILY_LIMIT, MAIL_DAILY_VERIFY_LIMIT
```

Không đặt `MAIL_TRANSPORT` thì mail tắt. Đã đặt mà thiếu cấu hình thì server không khởi động (cố ý).

## 8. Giới hạn đã biết

- Webhook ngân hàng (SePay) tắt vì không có khóa. Khi bật mà dùng một tài khoản ngân hàng chung, giao dịch không có mã đơn không hiện cho chủ sân nào (`owner_id` rỗng): rủi ro khoản tiền không mã đơn.
- Giải mẫu không được tạo mới, nên sau vài tuần mọi giải mẫu đều "đã kết thúc"; giải "Gò Vấp Star" không có bảng tỉ số trong dữ liệu mẫu nên trận đã qua của nó không có tỉ số.
- Giới hạn đăng nhập nằm trong bộ nhớ tiến trình (mất khi khởi động lại).
- Sao lưu cùng máy chủ (mục 3). Image dựng trên VPS, chưa có kho image ngoài.
