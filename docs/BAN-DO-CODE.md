# Bản đồ code GGO (đọc 5 phút là biết mở file nào)

Dành cho bạn bị thầy gọi lên chạy web Local. Không cần biết lập trình sâu: chỉ cần biết **cái gì nằm ở đâu** và **dữ liệu đi đường nào**.

## 1. Dữ liệu nằm ở đâu? (câu thầy hay hỏi nhất)

| | Local (máy của bạn) | Production (web thật) |
|---|---|---|
| Dữ liệu lưu ở | **MySQL cài trên máy bạn** (database tên trong `.env`, mặc định `football_booking`) | **MySQL chạy trong Docker trên VPS Hostinger** (container `ggo-db`, xem `docs/DEPLOY-API.md`) |
| Ai kết nối | Express trên máy bạn (`npm start`, cổng 3000) | Express trong container `ggo-api` trên VPS |
| Cấu hình kết nối ở | file `.env` của bạn (không có trên GitHub) | file bí mật nằm trên VPS (không có trong repo) |
| Mở xem bằng | MySQL Workbench nối `127.0.0.1:3306` | không mở trong buổi demo |

Hai nơi là **hai database tách biệt**: bạn thêm/sửa/xoá ở Local thì web thật **không bị ảnh hưởng**.

> Lưu ý để khỏi trả lời sai: bản "prototype" (`npm run prototype`, cổng 4100) và các bản tĩnh dùng **dữ liệu giả lưu trong trình duyệt**, không có MySQL. Muốn cho thầy thấy dữ liệu vào MySQL thì **luôn chạy `npm start`**, mở `http://localhost:3000`, không dùng prototype.

## 2. Thư mục nào làm gì

```
ggo/            (tên thư mục sau khi clone; bạn có thể đặt tên khác)
├── *.html        Các trang (index.html, login.html, product-detail.html, owner-settings.html…)
├── css/app.css   Màu, font, giao diện chung (biến màu/font ở đầu file)
├── js/           Code chạy trong trình duyệt (giao diện, gọi server)
│   ├── api.js        Chỗ DUY NHẤT trình duyệt gọi server (mỗi việc là một hàm của đối tượng api: login, createBooking…)
│   ├── api-mock.js   Dữ liệu giả cho prototype (không dùng khi chạy npm start)
│   └── owner/        Các trang của chủ sân
├── src/          Server (Express, Node.js)
│   ├── server.js     Điểm bắt đầu: `npm start` chạy file này
│   ├── app.js        Lắp các đường dẫn /api/... và phiên đăng nhập
│   ├── config.js     Đọc cấu hình từ .env
│   ├── db.js         Cửa duy nhất nối MySQL
│   ├── routes/       Mỗi file = một nhóm địa chỉ /api (auth.js, bookings.js, venues.js, owner-*.js…)
│   ├── services/     Luật nghiệp vụ (đặt sân, huỷ, hoàn tiền…) mà routes gọi
│   ├── middleware/   Kiểm tra chung: đã đăng nhập chưa, đúng vai trò chưa, CSRF
│   └── seed/         Nạp dữ liệu mẫu
├── db/
│   ├── schema.sql    Toàn bộ bảng MySQL (tên bảng, tên cột)
│   └── migrations/   Các bước nâng cấp cho DB đã có dữ liệu
├── scripts/      Lệnh phụ: db-init.js (tạo bảng), db-seed.js (nạp mẫu), prototype-server.js…
├── mock/         Dữ liệu mẫu dạng JSON (tài khoản, sân, đơn)
├── tests/        Kiểm thử tự động của server (`npm test`)
├── e2e/          Kiểm thử mở trình duyệt thật (không cần cho buổi demo)
├── docs/         Tài liệu
└── .env          Cấu hình bí mật CỦA BẠN (do `npm run setup` tự tạo, KHÔNG đưa lên GitHub; `.env.example` chỉ là bản mẫu)
```

## 3. Luồng dữ liệu: giao diện → server → database

```
Trình duyệt (HTML + js/)  ──fetch──▶  Express (src/)  ──SQL──▶  MySQL
   người dùng bấm nút        js/api.js     routes/ → services/       db.js        bảng trong schema.sql
        ◀──────────────  JSON trả về  ◀──────────────  dòng đọc ra  ◀──────────
```

Ví dụ **đăng nhập**:

1. Trang `login.html`, code ở `js/auth-page.js`, gọi `api.login(...)`.
2. `js/api.js` gửi `POST /api/auth/login` tới server.
3. `src/routes/auth.js` (đoạn `router.post('/login'`) tìm người dùng trong bảng `users`, so mật khẩu bằng `bcrypt.compare`, rồi mở phiên đăng nhập (lưu trong bảng `sessions`).
4. Trình duyệt nhận cookie `fb.sid`; các lần gọi sau server biết đây là ai.

Ví dụ **đặt sân**:

1. Trang `product-detail.html`, code `js/venue.js` (hàm `submitBooking`) gọi `api.createBooking(...)`.
2. `js/api.js` gửi `POST /api/bookings`.
3. `src/routes/bookings.js` (`router.post('/'`) kiểm tra đúng là khách đã đăng nhập, rồi gọi `createBooking` trong `src/services/bookingCore.js`.
4. `src/services/bookingCore.js` kiểm luật (giờ còn trống, sân có cho Trả tại sân không…) rồi `INSERT INTO bookings` — mỗi đơn là một dòng trong bảng `bookings`.
5. Chống hai người đặt trùng giờ: khoá duy nhất `uq_booking_slot` ngay trong `db/schema.sql`.

## 4. Thầy hỏi → mở file nào

| Thầy hỏi | Mở |
|---|---|
| Đăng nhập chạy thế nào? | `src/routes/auth.js` (`/login`), `js/auth-page.js` |
| Mật khẩu lưu ra sao? | `src/routes/auth.js` (`bcrypt.hash` ở `/register`), cột `password_hash` bảng `users` trong `db/schema.sql` |
| Đặt sân chạy thế nào? | `js/venue.js` (`submitBooking`) → `src/routes/bookings.js` → `src/services/bookingCore.js` |
| Dữ liệu lưu bảng nào? | `db/schema.sql` (`CREATE TABLE users`, `venues`, `courts`, `bookings`) |
| Kết nối DB ở đâu? | `src/db.js` (nối MySQL), `src/config.js` + `.env` (địa chỉ, tên, mật khẩu DB) |
| Giao diện gọi server thế nào? | `js/api.js` (`transport`) |
| Đổi màu, font? | đầu `css/app.css` (biến `--lime-400`, `--font-body`) |
| Quyền chủ sân/khách/admin? | `src/middleware/auth.js` (`requireRole`) |
| Luật giữ chỗ 15 phút… | `src/rules.js` |

## 5. Chạy để cho thầy xem

- Chạy thật có MySQL: `npm install`, `npm run setup` (tự tạo `.env`, database, bảng và dữ liệu mẫu), `npm run check` (kiểm từng mục), `npm start`, mở `http://localhost:3000`. Từng bước, cả Windows và Mac: xem `docs/CHAY-LOCAL.md`. Nạp lại dữ liệu mẫu (xóa dữ liệu trên máy): `npm run db:reset`.
- **Không** dùng `npm run prototype` để demo dữ liệu vào MySQL (đó là bản giả trong trình duyệt).
- Trang đăng nhập (chạy `npm start`) có khung "Tài khoản demo dùng chung, mật khẩu Matkhau@123" với hai nút bấm nhanh: **Khách hàng** (khach1@datsan.local) và **Chủ sân** (chusan2@datsan.local). Tài khoản **quản trị** không có nút (cố ý không lộ ra web): gõ tay `admin@datsan.local` với cùng mật khẩu; các tài khoản này nằm trong `mock/users.json`.
- Đọc dòng vừa đổi trong MySQL Workbench: xem `docs/BAI-TAP-DUOT.md` bài (c).

## 6. Các tài liệu liên quan

`docs/CHAY-LOCAL.md` (cách cài và chạy: `npm run setup`, `npm run check`, `npm run db:reset`) — phần chạy Local; `docs/KICH-BAN-DEMO.md` (kịch bản demo), `docs/BAI-TAP-DUOT.md` (tập các việc thầy bắt làm), `docs/HOI-DAP.md` — cùng bộ tài liệu này.
