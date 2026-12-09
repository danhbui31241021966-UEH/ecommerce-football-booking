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

Khởi tạo lại dữ liệu, phục hồi từ sao lưu, bản diễn tập: mục 9 và 10.

### Cập nhật bản mới (DB đã có dữ liệu)

```bash
git commit ...                    # cây git phải sạch
bash scripts/vps.sh build
bash scripts/vps.sh upgrade       # = backup-now + migrate + api
```

`db`, `init` không chạy lại; dữ liệu nằm ở volume. Schema đổi bằng các bước thêm trong `db/migrations/*.sql` (chỉ thêm, chạy lại không đổi gì), tên các bước đã áp ghi ở bảng `schema_migrations`. `migrate` chạy `node scripts/db-migrate.js` trong image mới; `bash scripts/vps.sh migrate` riêng lẻ cũng được, và `GGO_MIGRATE_ARGS=--status` chỉ báo còn thiếu bước nào (thoát 1 nếu thiếu).

Nếu quên `migrate` (DB cũ hơn mã): `ggo-api` ở production **không khởi động**, thoát mã 1 với thông báo "schema DB chưa tới bản mã cần" kèm lệnh `db-migrate` — thay vì chạy lên rồi trả 500 rải rác. Container dừng, DB không bị đụng; chạy `migrate` rồi `api` lại.

Đã thử trên bản thử với DB có dữ liệu: sao lưu trước (73 KB), 4 bước được áp, số dòng mọi bảng không giảm (chỉ thêm bảng `schema_migrations` 4 dòng và cột `users.email_verified_at`), đơn #1120 và #1127 còn nguyên, chạy `migrate` lần hai báo "schema đã đủ" và không đổi gì.

Kiểm nhanh: `ADMIN_PASSWORD=... U=http://127.0.0.1:3041 node scripts/trial-check.mjs`.

Healthcheck của `ggo-api` đặt khi chạy: kiểm mỗi 3 giây (timeout 3 giây, 3 lần hỏng thì unhealthy, chờ khởi động 2 giây). Đo thực tế từ `docker run` đến healthy: khoảng 5,7–5,8 giây (`vps.sh api` in con số này). Hệ quả: Traefik bỏ qua container chưa healthy, nên khi đã bật `GGO_TRAEFIK=1`, mỗi lần thay bản có khoảng ~6 giây request rơi về `ggo-static` (bản mock) rồi mới về lại backend.

## 3. Sao lưu và phục hồi

- `bash scripts/vps.sh backup-now`: một bản ngay. Bản nằm ở volume `ggo-backups` (`/backups/ggo-<UTC>.sql.gz`).
- `bash scripts/vps.sh restore-test`: lấy bản mới nhất, phục hồi vào MySQL dùng một lần (`ggo-restore-test`, tự xóa), so số dòng từng bảng (trừ `sessions`) với DB đang chạy, in KHỚP hoặc KHÁC.
- Phục hồi thật khi mất dữ liệu: `GGO_CONFIRM_RESTORE=yes bash scripts/vps.sh restore` (đè lên DB đang chạy, sao lưu bản hiện tại trước; chi tiết và phần đã diễn tập ở mục 9). Mật khẩu root MySQL nằm ở `/opt/ggo-api/secrets/db-root-password`.
- Giới hạn: bản sao lưu cùng VPS và cùng ổ đĩa với dữ liệu; chưa có bản ra ngoài máy.

## 4. Gỡ

- `bash scripts/vps.sh down`: gỡ container và mạng, **giữ** volume, bí mật, image (dựng lại bằng `db`, `api`, `backup`).
- `GGO_CONFIRM_PURGE=yes bash scripts/vps.sh purge`: gỡ **sạch** kể cả volume dữ liệu, sao lưu, bí mật, image, `/opt/ggo-api`. Không thể hoàn tác.

## 5. Bước chuyển sang Traefik (chưa áp dụng)

Công tắc là một biến: `GGO_TRAEFIK=1 bash scripts/vps.sh api` tạo lại `ggo-api` kèm nhãn dưới đây; không đặt biến thì không có nhãn (cũng là đường lùi về mock). Xem trước không đụng VPS: `GGO_DRY_RUN=1 GGO_TRAEFIK=1 bash scripts/vps.sh api` in script sẽ chạy. Đã so nhãn dry-run với `docker inspect ggo-static`: cùng khóa `enable`, `entrypoints=websecure`, `rule=Host(...)`, `tls.certresolver=letsencrypt`, `loadbalancer.server.port`; khác ở tên router/service (`ggo-api` thay `ggo`), cổng 3000 thay 8080, và thêm `priority=50`. Phần chạy thật với Traefik **chưa được thử**.

`ggo-static` và `ggo-mail` đang có router riêng cho `Host(\`ggo.srv1741374.hstgr.cloud\`)`. Traefik chạy ở mạng host nên chạm được IP của container trong `ggo-net`; không cần nối mạng nào của Traefik. Nhãn không thêm được vào container đang chạy nên phải tạo lại. Nhãn mà công tắc thêm:

```
--label traefik.enable=true
--label 'traefik.http.routers.ggo-api.rule=Host(`ggo.srv1741374.hstgr.cloud`)'
--label traefik.http.routers.ggo-api.entrypoints=websecure
--label traefik.http.routers.ggo-api.tls.certresolver=letsencrypt
--label traefik.http.routers.ggo-api.priority=50
--label traefik.http.services.ggo-api.loadbalancer.server.port=3000
```

Giải thích: `ggo-static` giữ priority mặc định (độ dài rule, 34), nên `priority=50` cho Express đứng trước; router `ggo-mail` ở 100 với `PathPrefix(/mail-api)` vẫn thắng cho `/mail-api`. Giữ `ggo-static` chạy để lùi về nhanh. Tên entrypoint và certresolver lấy theo nhãn của `ggo-static`; phần nhãn này **chưa được thử** (chưa đụng Traefik). Đặt `HOST` nghe trong container là `0.0.0.0` (đã có); app tin đúng một proxy (`trust proxy 1`), khớp một Traefik.

### Trình tự chuyển (người phụ trách chạy; chưa chạy lần nào)

Quyết định: khi mở thật, `ggo-mail` dừng và `ggo-api` được cả trần Gmail dùng (400 thư/ngày, trong đó xác nhận 250). Hai dịch vụ dùng chung một tài khoản Gmail nên không được cùng gửi ở trần cao.

```bash
# 1. Trước khi đụng gì: sao lưu và chụp trạng thái
bash scripts/vps.sh backup-now
# 2. Dừng ggo-mail (đang chạy với trần 400; dừng thì không còn ai gửi bằng bộ đếm đó)
ssh <vps> 'docker stop ggo-mail'
# 3. Nâng trần của ggo-api: sửa /opt/ggo-api/api.env
ssh <vps> "sed -i 's/^MAIL_DAILY_LIMIT=.*/MAIL_DAILY_LIMIT=400/; s/^MAIL_DAILY_VERIFY_LIMIT=.*/MAIL_DAILY_VERIFY_LIMIT=250/' /opt/ggo-api/api.env && grep '^MAIL_DAILY' /opt/ggo-api/api.env"
# 4. Xem trước, rồi tạo lại ggo-api có nhãn Traefik và mail (~6 giây không phục vụ, mục 2)
GGO_DRY_RUN=1 GGO_TRAEFIK=1 GGO_MAIL=1 bash scripts/vps.sh api | grep -c traefik
GGO_TRAEFIK=1 GGO_MAIL=1 bash scripts/vps.sh api
# 5. Kiểm từ ngoài: /api/meta có mailEnabled:true; /mock/users.json là 404; /mail-api vẫn do ggo-mail, nay dừng nên không còn gì ở đó
curl -s https://ggo.srv1741374.hstgr.cloud/api/meta | head -c 300
```

Lưu ý: dừng `ggo-mail` làm bản mock mất mail xác nhận (đường `/mail-api` không còn); chấp nhận khi backend đã nhận toàn bộ lưu lượng. Bộ đếm hạn mức của `ggo-mail` về 0 khi nó chạy lại, nên nếu bật lại thì xem phần lùi bên dưới. Sau khi chuyển, tắt tunnel/proxy thử và nhớ `MAIL_ALLOWED_ORIGINS` của `ggo-mail` đúng host này nếu còn dùng.

## 6. Lùi về bản mock

Thứ tự (người phụ trách chạy; chưa chạy lần nào), đảo của mục 5: bật `ggo-mail` lại trước, rồi hạ `ggo-api`.

```bash
# 1. Bật lại ggo-mail (restart policy unless-stopped; bộ đếm của nó bắt đầu từ 0, trần mặc định 400/250)
ssh <vps> 'docker start ggo-mail'
# 2. Hạ trần ggo-api về thấp để 400 + 100 không vượt trần Gmail 500/ngày: sửa api.env
ssh <vps> "sed -i 's/^MAIL_DAILY_LIMIT=.*/MAIL_DAILY_LIMIT=100/; s/^MAIL_DAILY_VERIFY_LIMIT=.*/MAIL_DAILY_VERIFY_LIMIT=60/' /opt/ggo-api/api.env"
# 3. Tạo lại ggo-api KHÔNG nhãn (không đặt GGO_TRAEFIK): router `ggo` của ggo-static lại nhận mọi request
GGO_MAIL=1 bash scripts/vps.sh api
```

Hoặc bỏ hẳn `ggo-api`: `docker rm -f ggo-api` (bước 1 vẫn làm). DB và sao lưu giữ nguyên (`ggo-db`, `ggo-backup` chạy hoặc `down` tùy ý). Không cần đụng `ggo-static`. Đơn đặt trên backend không sang bản mock (hai nơi dữ liệu khác nhau).

## 7. Mail

`ggo-api` tự gửi mail trong tiến trình (xác nhận email và 3 thư thông báo đặt sân), dùng lại `src/mail` (token, mẫu thư, giới hạn, SMTP); không gọi vòng qua `ggo-mail` hay trình duyệt, nên đổi máy hay đổi trình duyệt vẫn đúng. Trạng thái xác nhận nằm ở `users.email_verified_at`. `ggo-mail` và bản mock vẫn chạy như cũ (đường lùi).

Biến môi trường (tên và ý nghĩa ở `.env.example`): `MAIL_TRANSPORT=smtp`, `MAIL_TOKEN_SECRET`, `MAIL_PUBLIC_ORIGIN` (https, đúng host công khai), `SMTP_USER`, `SMTP_PASS`, tùy chọn `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `MAIL_IP_VERIFY_LIMIT`, `MAIL_DAILY_LIMIT`, `MAIL_DAILY_VERIFY_LIMIT`. Bí mật đọc từ file bằng `MAIL_TOKEN_SECRET_FILE`, `SMTP_USER_FILE`, `SMTP_PASS_FILE`, mount chỉ đọc đúng tệp cần dùng (dùng chung nguồn `/opt/ggo-mail/*` được, đừng sao chép). Không đặt `MAIL_TRANSPORT` thì mail tắt (đăng ký không đòi email).

Bật trên VPS: `GGO_MAIL=1 bash scripts/vps.sh api` mount chỉ đọc `/opt/ggo-mail` vào `/run/ggo-mail` và nạp `/opt/ggo-api/api.env` (chmod 600, không nằm trong repo) gồm `MAIL_TRANSPORT=smtp`, `MAIL_PUBLIC_ORIGIN`, `MAIL_TOKEN_SECRET_FILE`, `SMTP_USER_FILE`, `SMTP_PASS_FILE` (trỏ `/run/ggo-mail/...`), `MAIL_DAILY_LIMIT=100`, `MAIL_DAILY_VERIFY_LIMIT=60`. Ứng dụng tự đọc `*_FILE` của mail; `entrypoint.sh` **không** được đọc hộ các biến này (đặt cả `X` lẫn `X_FILE` là lỗi, container không lên). Dấu hiệu bật đúng: log có `mail: SMTP sẵn sàng`, `/api/meta` có `mailEnabled:true`. Đã kiểm trên bản thử: SMTP verify thành công, và một thư thật gửi bằng đúng service/hàng đợi/transport của ggo-api trong container, Gmail trả `250 2.0.0 OK`. Cách gửi: `docker exec -i ggo-api node -` chạy `sendVerify` của `src/mail/embedded.js` tới chính hộp thư hệ thống (không tạo tài khoản, không ghi gì vào DB).

Hạn mức ngày: Gmail 500 thư/ngày cho một tài khoản, mà `ggo-api` và `ggo-mail` dùng chung tài khoản nhưng đếm riêng. `ggo-mail` giữ mặc định 400 (xác nhận 250), nên khi cả hai cùng chạy (bản thử, đường lùi) `ggo-api` đặt 100 → tổng 400 + 100 = 500, vừa đúng trần; để mặc định cả hai là 800, vượt trần. Khi mở thật `ggo-mail` dừng và `ggo-api` lên 400/250 (mục 5). Đổi một bên thì phải chỉnh bên kia.

Vận hành: thư gửi qua hàng đợi trong RAM (tối đa 200, 5 kết nối SMTP song song), nên yêu cầu của người dùng trả lời ngay; SMTP hỏng thì thao tác đặt sân vẫn thành công, lỗi chỉ hiện trong log dạng `mail: send_failed code=...` (không có token hay mật khẩu), và lúc khởi động có dòng `mail: SMTP sẵn sàng` hoặc `mail: SMTP không dùng được code=...`. Khởi động lại server thì thư đang xếp hàng mất (thông báo trong web vẫn còn). Giới hạn đếm trong RAM nên cũng về 0 khi khởi động lại.

Không đặt `MAIL_TRANSPORT` thì mail tắt; đã đặt mà thiếu cấu hình thì server không khởi động (cố ý). `entrypoint.sh` không đọc hộ biến mail, `ggo-mail` đọc bí mật ở `/opt/ggo-mail/{smtp-user,smtp-pass,token-secret}` (chmod 600, uid 1000) và `ggo-api` mount chỉ đọc đúng thư mục đó, không sao chép.

## 8. `/mock/` không còn do Express phục vụ

Bản backend không phục vụ `/mock/*.json` (trước đây lộ danh sách tài khoản mẫu, gồm email quản trị). Chỉ `js/api-mock.js` đọc các tệp đó và chỉ được nạp ở chế độ mock; chế độ backend không cần. Máy chủ prototype và bản tĩnh (`ggo-static`) vẫn phục vụ `/mock/`.

## 9. Giới hạn đã biết

- Webhook ngân hàng (SePay) tắt vì không có khóa. Khi bật mà dùng một tài khoản ngân hàng chung, giao dịch không có mã đơn không hiện cho chủ sân nào (`owner_id` rỗng): rủi ro khoản tiền không mã đơn.
- Giải mẫu không được tạo mới, nên sau vài tuần mọi giải mẫu đều "đã kết thúc"; giải "Gò Vấp Star" không có bảng tỉ số trong dữ liệu mẫu nên trận đã qua của nó không có tỉ số.
- Giới hạn đăng nhập nằm trong bộ nhớ tiến trình (mất khi khởi động lại).
- Sao lưu cùng máy chủ (mục 3). Image dựng trên VPS, chưa có kho image ngoài.
- **Tài khoản demo dùng chung có mật khẩu công khai.** Người lạ đăng nhập chủ sân demo sửa được tên, mô tả, số điện thoại của sân mẫu và huỷ đơn ở sân đó. Đã chấp nhận cho đồ án.
- **Khóa nơi nhận tiền của tài khoản demo:** tài khoản chủ sân demo dùng chung (mật khẩu công khai) không đổi được tài khoản ngân hàng nhận tiền của sân: `PUT /api/owner/venues/<id>` có trường ngân hàng khác trả 403 (nguồn danh sách tài khoản dùng chung: `src/services/sharedAccounts.js`), để khách chuyển khoản luôn về đúng tài khoản chủ dự án. Đã kiểm trên bản thử (commit c964e9c): chusan2 đổi số tài khoản sân 2 → 403, dữ liệu nguyên vẹn. Sân mẫu của lớp vẫn sửa được tên, mô tả, số điện thoại (dòng trên).
- **Link trong thư của bản thử trỏ về tên miền chính.** Link xác minh/đặt lại mật khẩu dựng từ `MAIL_PUBLIC_ORIGIN` (tên miền công khai), nên bấm từ thư gửi ra khi đang chạy bản thử sẽ mở trang công khai (bản mock), không phải bản thử. Chấp nhận vì bản thử chỉ tạm; khi mở thật `MAIL_PUBLIC_ORIGIN` đã đúng.
- **Dữ liệu mẫu "đã chạy vài tuần".** `scripts/vps.sh init` nạp thêm ~3 tuần lịch sử nhất quán (đơn đã chơi đều đã thu tiền, đơn huỷ hoàn theo bậc chính sách hiện hành, vài lượt vắng mặt) và để mỗi chủ sân mẫu có ≥2 đơn chờ duyệt thật ở sân mặc định; tác vụ làm mới giữ hình dạng đó (đơn đã qua giờ không còn ở trạng thái chờ: đơn điện thoại chưa thu được đánh dấu đã thu tại sân; chuông mỗi tài khoản mẫu chỉ còn tối đa 5 thông báo chưa đọc, chỉ đụng thông báo của tài khoản mẫu và không đụng thông báo từ đơn của người thật). Cố ý bỏ qua: lịch sử không có `bank_transactions` (thu tiền ghi `paid_via='owner'`). Khởi tạo mặc định cho test/dev/e2e không đổi (`resetDemo()` không có `lived`). Giới hạn còn lại: thông báo không gắn đơn của người thật gửi tới tài khoản mẫu có thể bị đánh dấu đã đọc nếu cũ hơn 6 giờ và nằm ngoài 5 thông báo chưa đọc mới nhất.
- **Tài khoản mẫu dùng chung không bị hạn chế theo độ tin cậy** (nguồn danh sách: `src/services/sampleAccounts.js`): số lần vắng/huỷ muộn vẫn được đếm nhưng không khóa đặt sân, vì người lạ dùng chung các tài khoản này. Người dùng thường giữ luật cũ.
- **`/styleguide` và `/styleguide.html` trả 404 ở production** (prototype/mock giữ nguyên).
- **Thư chờ gửi và bộ đếm trần mail nằm trong RAM**, mất khi `ggo-api` khởi động lại (mỗi lần `upgrade`/`api`). Mất thư chờ chỉ làm mất email, thông báo trong web vẫn có; bộ đếm về 0 nên trong ngày có khởi động lại thì số thư thật có thể vượt trần cấu hình (Gmail vẫn là trần cuối: 500/ngày).
- **Email là duy nhất cả khi chưa xác minh**: người khác đăng ký trước bằng email của bạn thì bạn không đăng ký được bằng email đó (thông báo "Email này đã được đăng ký"); chưa có cách giành lại ngoài sửa DB.
- **Phục hồi từ sao lưu mất dữ liệu sau thời điểm sao lưu**: sao lưu mỗi 6 giờ, nên tối đa mất ~6 giờ đơn, tài khoản, thay đổi, và người dùng đăng nhập sau thời điểm đó phải đăng nhập lại (`sessions` nằm trong bản dump). Lệnh có chốt xác nhận, chọn bản bằng `GGO_RESTORE_FILE` (mặc định bản mới nhất, liệt kê: `docker exec ggo-backup ls /backups`):

```bash
GGO_CONFIRM_RESTORE=yes bash scripts/vps.sh restore
```

  Làm theo thứ tự: dừng `ggo-api` → sao lưu bản **hiện tại** (để lùi được; không sao lưu được thì dừng, chưa đụng DB) → nạp đè bản chọn (dump có `DROP TABLE IF EXISTS` từng bảng) → `migrate` → dựng lại `ggo-api` với cờ đang dùng (mail/Traefik đọc từ container hiện tại). **Đã diễn tập thật** trên bản riêng `ggo-test-reh` (cùng commit): tạo đơn 1105, sao lưu, tạo đơn 1106, restore → đơn 1105 trở lại, đơn 1106 mất, schema đủ, `ggo-api` healthy sau 5,7 s, trial-check qua được. Chưa thử trên bản thử đang chạy và chưa thử với cờ mail/Traefik bật (chỉ đọc cờ đã kiểm trên container thật của bản thử, không chạy).

## 10. Trước giờ mở thật

DB bản thử đang có đơn thử (1120, 1127–1130 và những gì lane QA tạo thêm) và có thể có tài khoản đăng ký bằng địa chỉ thật. Người phụ trách chọn một:

**A. Giữ DB này.** Không làm gì thêm; dữ liệu thử nằm lẫn dữ liệu thật. Muốn dọn riêng thì xóa đơn thử bằng SQL theo id sau khi sao lưu (`bash scripts/vps.sh backup-now` trước).

**B. Khởi tạo lại dữ liệu** (ý đã chốt: làm ngay trước giờ mở). Một lệnh, có chốt xác nhận:

```bash
GGO_CONFIRM_RESET=yes bash scripts/vps.sh reset-data     # cần đã `build` commit hiện tại
```

Thứ tự: kiểm có image/DB/bí mật (thiếu thì chưa đổi gì) → đọc cờ mail/Traefik của `ggo-api` đang chạy → gỡ `ggo-api` (ngừng ghi) → sao lưu (không thành công thì dừng, chưa đụng DB) → bỏ `ggo-db` và volume dữ liệu → `db` → `init` → `api` với cờ cũ. **Giữ**: bí mật (mật khẩu quản trị cũ vẫn dùng được, `init` đặt lại đúng mật khẩu đó), `api.env`, volume sao lưu (bản trước reset còn, phục hồi bằng `restore` ở mục 9), image, `ggo-backup`. **Mất**: toàn bộ đơn/tài khoản/dữ liệu trong DB, thay bằng dữ liệu mẫu mới. Gián đoạn khoảng một phút (gỡ API → dựng lại DB → init → API healthy). `init` vẫn từ chối DB đã có bảng, `purge` vẫn là gỡ sạch (mất cả sao lưu, bí mật, `api.env`).

**Đã diễn tập thật** trên bản riêng `ggo-test-reh` (không mail, không Traefik), ở commit hiện tại: deploy từ đầu preflight → secrets → build → db → init → api → backup chạy trơn (api healthy 5,9 s); tạo 2 đơn (đơn 1105, 1106), `reset-data` → DB về đúng như mới (1104 đơn, 18 người dùng, 4 bước migrate), bản sao lưu trước reset còn, mật khẩu quản trị vẫn là cái cũ (đăng nhập quản trị 200), `ggo-api` healthy. Không xác nhận thì từ chối (thoát 1). **Đã chạy trên bản thử thật (cờ mail bật, không Traefik; image 2eca75c):** đọc ra `mail=1 traefik=0`, sao lưu xong 79 KB, DB mới có 418 người dùng (18 mẫu + 400 khách nền không đăng nhập được), `ggo-api` healthy 5,8 s, `/api/meta` mailEnabled:true, log `mail: SMTP sẵn sàng`, trial-check qua; cả lệnh khoảng một phút, không khác mô tả trên. **Chưa thử:** `reset-data` trên bản có Traefik bật.

Bản diễn tập chạy bằng `GGO_NAME=ggo-test-<tên> GGO_API_PORT=<cổng> bash scripts/vps.sh <lệnh>`: mọi tên (container, mạng, volume, image `ggo-test-<tên>-api`, `/opt/ggo-test-<tên>`) đổi theo tiền tố nên không thể trúng bản thử; tiền tố phải khớp `ggo-test-<tên>`, cổng phải đặt riêng, và mail/Traefik bị từ chối. Gỡ sạch bằng `GGO_NAME=... GGO_CONFIRM_PURGE=yes bash scripts/vps.sh purge`; đã kiểm sau purge không còn container/volume/mạng/image/thư mục nào của bản diễn tập và bản thử (container, volume, image, `/opt/ggo-api`, số đơn) giống hệt trước.
