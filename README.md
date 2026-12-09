# GGO – Website đặt sân bóng đá mini tại TP.HCM

**Thấy sân trống, đặt là đá.** Đồ án môn Phát triển ứng dụng Thương mại điện tử – Nhóm 8.

GGO giúp người chơi tìm sân bóng mini 5/7 người theo giờ, xem giá và lịch trống, đặt sân và theo dõi lịch đặt. Chủ sân quản lý sân, giá, lịch và xác nhận thanh toán; quản trị viên hỗ trợ tài khoản và các trường hợp ngoại lệ. Khách có thể xem sân mà không cần đăng nhập. Website không giữ tiền; khách chuyển khoản trực tiếp cho chủ sân.

## Các trang

- `index.html` – Trang chủ, tìm theo ngày/giờ/loại sân/khu vực và xem giờ gần nhất còn trống.
- `products.html` – Tìm theo tên sân; lọc ngày, giờ, quận, loại sân (5/7 người), giá và giờ chót; sắp xếp giá tăng/giảm.
- `product-detail.html` – Thông tin sân, lịch giờ và luồng đặt sân; thêm giờ cụ thể vào giỏ sân.
- `cart.html` – Giỏ sân: xem các giờ đã thêm, tình trạng và giá mới nhất; bỏ giờ hoặc mở lại lịch để đặt.
- `about.html` – Giới thiệu GGO.
- Tài khoản khách: `login.html`, `register.html`, `my-bookings.html`, `booking.html`, `notifications.html`.
- Pass sân: `transfers.html`, `transfer.html`.
- Ghép kèo: `matches.html`, `match.html`, `match-new.html`.
- Nhờ báo giá: `requests.html`, `request.html`, `request-new.html`.
- Giải đấu: `leagues.html`, `league.html`.
- Chủ sân: `owner.html`, `owner-schedule.html`, `owner-bookings.html`, `owner-settings.html`, `owner-requests.html`, `owner-leagues.html`, `owner-league.html`.
- Quản trị: `admin.html`, `admin-bookings.html`, `admin-logs.html`.

## Chức năng Buổi 3

- Tìm sân theo tên; kết hợp với lọc quận, loại sân 5/7 người và các bộ lọc có sẵn; sắp xếp theo giá tăng dần/giảm dần. Mặc định vẫn ưu tiên giờ có thể đặt.
- Trang danh sách sân lấy dữ liệu qua API/mock; chi tiết sân mở theo `id` trên URL.
- Giỏ sân lưu từng khung giờ cụ thể trong trình duyệt (`localStorage`), mỗi dòng là một chỗ riêng, không có số lượng `+`/`−`. Lịch và giá được tải lại trước khi hiển thị; giờ không còn trống bị loại khỏi tổng và không thể đặt từ giỏ sân.
- Giỏ sân chỉ là danh sách nháp, **không giữ chỗ**. Đặt từng giờ qua luồng booking hiện tại; chủ sân có thể nhận yêu cầu/giữ giờ theo luật GGO. GGO không gom nhiều giờ thành một đơn thanh toán.

## Công nghệ

- Giao diện: HTML5, CSS3 và JavaScript ES modules, không dùng framework.
- Máy chủ: Node.js 20+ và Express 5; dữ liệu nghiệp vụ và phiên đăng nhập lưu trong MySQL 8.
- Kiểm thử: bộ test Node.js và kiểm thử trình duyệt Playwright.

## Mở website

- **Bản live (chính):** https://ggo.srv1741374.hstgr.cloud – chạy trên VPS (Docker + Traefik). Canonical, sitemap và og:* đều trỏ về đây.
- **Cloudflare Pages chỉ chuyển hướng:** https://ggo-datsan.pages.dev (link đã nằm trong báo cáo nộp thầy) trả 301 về cùng đường dẫn và query trên VPS, vd `/products?q=x` → `https://ggo.srv1741374.hstgr.cloud/products?q=x`. Không còn trang hay Function nào trên Pages. Deploy: `node scripts/pages-deploy.mjs --redirect-to https://ggo.srv1741374.hstgr.cloud --branch main --production` (cần `wrangler` trong PATH; thử tại máy bằng `--dev`, cổng 8790; script chỉ đưa lên một file `_redirects`).
- **Bản tĩnh bằng Docker (VPS):** dữ liệu mẫu, không backend), phục vụ bằng nginx ở cổng 8080 trong container; `/x` → `x.html`, `/x.html` → 308 `/x`, link cũ 301, đường dẫn lạ 404. Build từ gốc repo: `docker build -f deploy/static/Dockerfile -t ggo-static .` (chỉ các file trong `deploy/static/Dockerfile.dockerignore` vào image, không có `.env`). Chạy thử: `docker run -d --name ggo-static -p 127.0.0.1:18480:8080 ggo-static`, rồi `node scripts/compare-status.mjs http://127.0.0.1:18480` để so mã phản hồi với bản đang chạy trên VPS. Public qua Traefik bằng label `Host(...)`, `tls.certresolver` và `loadbalancer.server.port=8080`. Muốn chỉ dựng thư mục tĩnh: `node scripts/static-build.mjs` (ra `dist/`, gồm `_redirects` và `_headers` CSP/frame-ancestors/HSTS; nginx khai báo cùng chính sách trong `deploy/static/nginx.conf`).
- **Backend thật trên VPS (bản thử, production, chỉ loopback):** Express + MySQL trong container `ggo-api`/`ggo-db`/`ggo-backup`, một bộ lệnh `scripts/vps.sh`; cách deploy, sao lưu, bước chuyển Traefik, cách lùi về bản mock và gỡ sạch: [docs/DEPLOY-API.md](docs/DEPLOY-API.md).
- **Service gửi mail (VPS, đợt 5):** `src/mail/` + `deploy/mail/Dockerfile`, nghe `/mail-api/*`. Build: `docker build -f deploy/mail/Dockerfile -t ggo-mail .` (**chưa được build thử**, máy dev không có Docker). Chạy ở máy: `MAIL_TRANSPORT=capture MAIL_CAPTURE_DIR=/tmp/ggo-mail MAIL_TOKEN_SECRET=<>=32 ký tự> MAIL_ALLOWED_ORIGINS=http://localhost:4100 MAIL_PORT=4126 npm run mail` (thư ghi thành JSON trong thư mục capture). Label Traefik đề xuất: `deploy/mail/traefik-labels.md`. Biến môi trường (không có gì trong repo):
  - Bắt buộc: `MAIL_TOKEN_SECRET` (≥32 ký tự), `MAIL_ALLOWED_ORIGINS` (origin cách nhau dấu phẩy, ví dụ `https://ggo.srv1741374.hstgr.cloud`; production chỉ https), `MAIL_TRANSPORT` (`smtp` hoặc `capture`; `capture` bị từ chối khi `NODE_ENV=production`).
  - SMTP: `SMTP_USER` (địa chỉ Gmail), `SMTP_PASS` (mật khẩu ứng dụng), tùy chọn `SMTP_HOST` (mặc định smtp.gmail.com), `SMTP_PORT` (mặc định 587 với STARTTLS bắt buộc; đặt 465 thì TLS ngay từ đầu), `MAIL_FROM` (mặc định = SMTP_USER).
  - Secret từ file: mỗi biến `MAIL_TOKEN_SECRET`, `SMTP_USER`, `SMTP_PASS` có dạng `<TÊN>_FILE` là đường dẫn tới file chứa giá trị (bỏ xuống dòng cuối). Đặt cả hai dạng cho cùng một secret, hoặc file không đọc được, thì service không khởi động. Trên VPS: `docker run -d --name ggo-mail -v /opt/ggo-mail:/run/ggo-mail:ro -e NODE_ENV=production -e MAIL_TRANSPORT=smtp -e MAIL_TRUST_PROXY=1 -e MAIL_ALLOWED_ORIGINS=<origin,...> -e MAIL_TOKEN_SECRET_FILE=/run/ggo-mail/token-secret -e SMTP_USER_FILE=/run/ggo-mail/smtp-user -e SMTP_PASS_FILE=/run/ggo-mail/smtp-pass ggo-mail`; ba file `token-secret`, `smtp-user`, `smtp-pass` chmod 600 và phải thuộc uid 1000 (user `node` trong image).
  - Khác: `MAIL_TRUST_PROXY` (số proxy tin cậy, 1 khi sau Traefik, mặc định 0), `MAIL_DAILY_LIMIT` (tổng thư/24 giờ, mặc định 400 vì Gmail cá nhân ~500), `MAIL_DAILY_VERIFY_LIMIT` (riêng thư xác nhận, mặc định 250, chừa chỗ cho thông báo), `MAIL_PORT` (mặc định 4126; image đặt 8090), `MAIL_CAPTURE_DIR` (chỉ cho capture).
- **Prototype trên máy:** `npm install`, sau đó `npm run prototype`; mở http://localhost:4100. Chạy bằng dữ liệu mẫu, không cần MySQL.
- **Chạy đầy đủ trên máy:** cần Node.js 20+ và MySQL 8. Tạo database/user MySQL riêng theo cấu hình cục bộ, sao chép `.env.example` thành `.env` và điền thông tin kết nối, rồi chạy:

  ```bash
  npm install
  npm run db:init
  npm run db:seed
  npm start
  ```

  Mở http://localhost:3000. Express bật chế độ API thật, kết nối MySQL cho dữ liệu nghiệp vụ và phiên đăng nhập, đồng thời phục vụ danh sách tệp tĩnh cho phép (các trang HTML ở gốc cùng `css/`, `fonts/`, `images/`, `js/`, `mock/`, `robots.txt`, `sitemap.xml`, `favicon.ico`). Các API đường tắt demo (`/api/dev/*`) chỉ được gắn khi bật cờ rõ ràng `ENABLE_DEV_ROUTES=true` và môi trường không phải production; để dùng các công cụ demo khi chạy Express cục bộ, khởi động bằng `ENABLE_DEV_ROUTES=true npm start`. Thiếu cờ thì các API này trả 404, kể cả khi `NODE_ENV=development`; production luôn tắt chúng. Không đưa `.env` lên GitHub. `npm run db:init` và `npm run db:seed` khởi tạo lại dữ liệu; chỉ chạy trên database dành cho dự án. Nếu chạy trên MySQL đã có dữ liệu cũ, cần chạy migration `db/migrations/202611040001_image_path_images.sql` để đổi đường dẫn ảnh sân trong DB từ `/img/` sang `/images/`. Chưa chạy migration thì ảnh vẫn hiện nhờ redirect `/img` → `/images`. Cũng với MySQL đã có dữ liệu, cần chạy `db/migrations/202611240001_refund_bank.sql` để thêm 3 cột `refund_bank_*` vào `bookings` (tài khoản khách nhận lại tiền); chưa chạy thì huỷ và đọc lịch đặt sẽ lỗi SQL. Cả hai file chạy lại nhiều lần vẫn an toàn. Bản live tĩnh hiện dùng dữ liệu mock nên chưa cần migration này.

  **Production (NODE_ENV=production), trong container sau Traefik:** Express nghe `0.0.0.0` (đặt lại bằng `HOST`), tin đúng một proxy (`trust proxy 1`: IP khách lấy từ X-Forwarded-For, cookie phiên `Secure` cần X-Forwarded-Proto=https của Traefik), không có bí mật nào ở mức request. Cổng của container không publish ra host, chỉ Traefik vào qua mạng docker. Server từ chối khởi động nếu `SESSION_SECRET` ngắn hơn 32 ký tự hoặc `SESSION_SECRET`/`DB_PASSWORD` còn `change_me…`. `SEPAY_API_KEY` tùy chọn: không đặt thì không có `/api/webhooks/sepay` (404), server ghi một dòng log lúc khởi động và chủ sân ghi nhận tiền bằng tay; đặt thì webhook chạy như mô tả ở PRD. `/api/dev/*` không tồn tại ở production.

## Kiểm thử responsive

Báo cáo đo 4 trang chính tại 1366, 768 và 390 px bằng Playwright/Chrome. Không tràn ngang ở cả 12 trường hợp; danh sách đổi 3/2/1 cột; menu không chồng lấn; banner đủ nội dung; ảnh tải đúng và không méo (52 ảnh có `alt`, `width`, `height`); các nút và ô chọn trên điện thoại cao tối thiểu 44 px sau khi sửa. Băng thẻ “Sân còn trống” trên trang chủ cuộn ngang trong khung riêng theo thiết kế, không làm tràn toàn trang. Số liệu chi tiết và giới hạn kiểm thử tại [docs/buoi2/bao-cao.md, mục 7](docs/buoi2/bao-cao.md#vii-responsive).

## Kiểm thử Buổi 3

1. Cài dependencies: `npm install`.
2. Terminal 1: chạy mock prototype, ví dụ `PROTO_PORT=4123 npm run prototype`.
3. Terminal 2, từ cùng repo: chạy tìm kiếm/sắp xếp ở điện thoại và desktop:

   ```bash
   U=http://127.0.0.1:4123 node e2e/b3-search.mjs 390
   U=http://127.0.0.1:4123 node e2e/b3-search.mjs 1366
   node --test tests/cart.test.js
   U=http://127.0.0.1:4123 node e2e/b3-cart.mjs 390
   U=http://127.0.0.1:4123 node e2e/b3-cart.mjs 1366
   ```

Các bài cart E2E cần prototype chạy ở cổng chỉ định; xem kết quả từng bước và ảnh trong `e2e/out/`. `npm test` chạy bộ kiểm thử backend (cần cấu hình DB kiểm thử); `npm run e2e:all` chạy toàn bộ E2E. Ảnh và bảng kết quả của Buổi 3: [docs/buoi3/Nhom08_Buoi3_GGO.docx](docs/buoi3/Nhom08_Buoi3_GGO.docx).

## Cấu trúc dự án

```text
ecommerce-football-booking/
├── index.html, products.html, product-detail.html, about.html, …  # 30 trang giao diện
├── css/                   # CSS chung và CSS theo khu vực
├── images/                # Ảnh, logo và biểu tượng
├── fonts/                 # Font Archivo
├── js/                    # ES modules giao diện, API và chế độ mock/real
├── mock/                  # Dữ liệu giả cho prototype và bản tĩnh
├── src/                   # Ứng dụng Express, API, nghiệp vụ và cấu hình
├── db/                    # Schema MySQL
├── scripts/               # Chạy server prototype, khởi tạo DB, seed và chuyển hướng Pages
├── tests/                 # Unit/integration tests backend
├── e2e/                   # Luồng kiểm thử trình duyệt Playwright
├── docs/                  # PRD, yêu cầu, kế hoạch và báo cáo Buổi 2–3
├── robots.txt, sitemap.xml, favicon.ico
├── package.json
└── README.md
```

## Phân công thành viên

| STT | Họ và tên | Vai trò | Nhiệm vụ Buổi 3 |
| --- | --- | --- | --- |
| 1 | Bùi Công Danh | Leader | Lập kế hoạch, thống nhất cấu trúc dữ liệu và quy ước đặt tên, rà soát và tích hợp các nhánh, hoàn thiện README |
| 2 | Trương Thanh Phong | UX/UI | Thiết kế ô tìm kiếm, sắp xếp và bố cục trang Giỏ sân |
| 3 | Phan Nhật Huy | UX/UI | Nội dung và trạng thái giao diện (giỏ trống, thêm trùng, giờ đã có người đặt), ảnh minh chứng responsive |
| 4 | Lê Viết Chí Hưng | Frontend | Tìm theo tên và sắp xếp giá trên `products.html`, kết hợp với bộ lọc |
| 5 | Lê Hoàng Nam | Frontend | Trang chi tiết đọc `URLSearchParams`, nút "Thêm vào giỏ sân", badge trên menu |
| 6 | Nguyễn Thành Đạt | Backend | `saveCart`/`loadCart` với `localStorage`; trang giỏ lấy lại lịch và giá |
| 7 | Trần Hữu Tuấn Bằng | Backend | Dữ liệu sân dùng chung, tìm theo tên ở API |
| 8 | Chu Đình Nghĩa | QA | Bảng kiểm thử, kiểm thử tự động ở 390/1366 px, nhật ký lỗi |

## Tài liệu

- [Yêu cầu sản phẩm (PRD)](docs/PRD.md)
- [Kế hoạch dự án Buổi 1](PROJECT_PLAN.md)
- [Yêu cầu Buổi 1](REQUIREMENTS.md)
- [Quy trình nghiệp vụ](business-workflow.md)
- [Phân tích đối thủ](competitor-analysis.md)
- [Báo cáo Buổi 2](docs/buoi2/bao-cao.md) và [hồ sơ nộp bài](docs/buoi2/nop-bai.md)
- [Báo cáo Buổi 3 (DOCX)](docs/buoi3/Nhom08_Buoi3_GGO.docx) và [ảnh minh chứng](docs/buoi3/screens/)

## Mật khẩu tài khoản demo

Seed dữ liệu demo cung cấp tài khoản mẫu; mật khẩu chung là `Matkhau@123`. Đây là **mật khẩu demo cho dữ liệu mẫu**, không dùng cho tài khoản thật. Tài khoản và email mẫu được nêu trong mã seed, không phải thông tin liên hệ của thành viên.

### Giữ dữ liệu mẫu "sống" trên DB thật

Dữ liệu mẫu tính mốc từ lúc nạp nên già đi theo ngày. `node scripts/sample-refresh.js` (thêm `--dry-run` để chỉ xem kế hoạch) bổ sung phần còn thiếu mà **không xóa hay nạp lại**: ghi "đã đá" cho đơn mẫu đã qua (không bao giờ ghi vắng), tỉ số cho trận giải mẫu đã qua (lấy vòng quanh từ bảng kết quả của chính giải đó trong seed; giải không có bảng thì để trống), đám đông nền cho các ngày mới trong chân trời đặt sân, và tạo lại kèo, nhu cầu báo giá, đơn pass mẫu theo ngày. Chỉ chạm tài khoản mẫu (id và email khớp `mock/users.json`) và cụm sân của chủ sân mẫu; ô đã có người thì bỏ qua; mỗi (loại, mẫu, ngày) chỉ ghi một lần nhờ bảng `sample_runs`. Server tự chạy lệnh này sau khi khởi động rồi mỗi giờ (lượt không còn gì để làm tốn vài chục mili giây; mỗi phần một transaction riêng, va chạm ô với người thật chỉ bỏ riêng đơn đó) khi `NODE_ENV=production` và `SAMPLE_REFRESH=true` (mặc định tắt). Biết giới hạn: sau vài tuần mọi giải mẫu đều đã kết thúc vì không tạo giải mới.

## Vấn đề đã gặp và cách xử lý

- Tìm kiếm và sắp xếp ban đầu nằm trong bộ lọc đang thu gọn nên người dùng không thấy; chuyển hai điều khiển ra ngoài.
- Bố cục điều khiển bị chật ở màn 390 px; xếp dọc và cho ô sắp xếp dùng toàn chiều rộng trên điện thoại.
- Sort giá làm sân hết giờ xen vào thứ tự sân còn giờ; tách hai nhóm rồi sort giá riêng trong mỗi nhóm.
- Test sau F5 lấy `value` của option quận, nhưng option này không khai báo thuộc tính đó; chuyển test sang chọn theo nội dung text của option rồi kiểm tra giá trị bộ lọc đã khôi phục.
- Giỏ hàng dùng chữ dễ hiểu nhầm là đặt chỗ hoặc cộng số lượng; đặt tên là “Giỏ sân”, mỗi dòng một giờ cụ thể và nói rõ giá/tình trạng có thể đổi, giỏ sân không giữ giờ.

## Repository GitHub

[https://github.com/danhbui31241021966-UEH/ecommerce-football-booking](https://github.com/danhbui31241021966-UEH/ecommerce-football-booking)

## Sử dụng AI

Agent hỗ trợ viết mã, test và tài liệu dưới sự điều phối của nhóm. Nhóm kiểm tra hành vi bằng test tự động trên prototype và ảnh chụp ở desktop/điện thoại; kết quả và giới hạn được ghi trong [báo cáo Buổi 3](docs/buoi3/Nhom08_Buoi3_GGO.docx). Không coi đề xuất AI là minh chứng thay cho test.

## Kiểm thử

- `npm test` – test backend; cấu hình database kiểm thử theo hướng dẫn trong `.env.example`/scripts.
- `npm run e2e` – chạy một luồng trình duyệt; `npm run e2e:all` – chạy toàn bộ bộ e2e.
  Một bước chỉ có nghĩa ở một chế độ (mock hoặc backend) in dòng `SKIP <flow> <bước> <lý do>` thay vì chạy; `run-all` đếm riêng cột `skip=`. Bước SKIP không phải FAIL nhưng cũng không phải đã kiểm: đọc lý do.
