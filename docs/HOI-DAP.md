# Hỏi – đáp: câu thầy có thể hỏi

Mỗi câu có **trả lời ngắn** (đọc to được) và **file để mở** nếu thầy bảo chỉ code. Câu đánh dấu ⚠ là chỗ **chưa kiểm được từ repo**, cần đúng người trong nhóm xác nhận trước khi trả lời.

---

**1. Dữ liệu của web lưu ở đâu?**
Lưu trong MySQL. Khi chạy trên máy mình (Local) thì MySQL cài ngay trên máy mình; web thật (Production) dùng MySQL chạy trong Docker trên VPS Hostinger. Hai nơi là hai database riêng.
Mở: `src/db.js`, `src/config.js`, `.env.example`, `docs/DEPLOY-API.md`.

**2. Vì sao không dùng Railway?** ⚠
Điều kiểm được trong repo: web thật đang chạy trên VPS Hostinger bằng Docker (`README.md`, `docs/DEPLOY-API.md`), nên DB và server nằm cùng một VPS của nhóm. Trong repo (README, docs, lịch sử commit) **không có chỗ nào nhắc tới Railway** hay ghi lý do chọn nơi chạy. Vì vậy câu "lý do thật" (ví dụ vì chi phí, vì đã có VPS…) **cần anh Đạt xác nhận**; đừng tự nghĩ ra lý do khi trả lời.

**3. Mật khẩu lưu như thế nào?**
Không lưu mật khẩu thật. Khi đăng ký, server băm mật khẩu bằng bcrypt rồi chỉ lưu chuỗi băm; đăng nhập thì băm rồi so khớp, không giải ngược lại được.
Mở: `src/routes/auth.js` (`bcrypt.hash` ở `/register`, `bcrypt.compare` ở `/login`), cột `password_hash` bảng `users` trong `db/schema.sql`.

**4. Đăng nhập chạy ra sao?**
Người dùng nhập số điện thoại hoặc email và mật khẩu; server tìm trong bảng `users`, so mật khẩu, nếu đúng thì mở một "phiên" và gửi cookie `fb.sid` về trình duyệt. Phiên được lưu trong bảng `sessions` của MySQL, hết hạn sau 7 ngày. Các lần gọi sau server nhìn cookie để biết là ai.
Mở: `src/routes/auth.js` (`/login`), `src/app.js` (khối `session({`), `js/auth-page.js`.

**5. Giao diện gọi server bằng cách nào?**
Mọi trang đều gọi qua một file là `js/api.js`: mỗi việc là một hàm (các hàm `login`, `createBooking`… của đối tượng api), bên trong dùng `fetch` gửi tới địa chỉ `/api/...` của server. Server trả JSON, giao diện vẽ lại.
Mở: `js/api.js` (hàm `transport`).

**6. Bảng nào lưu đơn đặt sân?**
Bảng `bookings`: mỗi đơn là một dòng (mã đơn, sân, giờ bắt đầu/kết thúc, trạng thái, giá, đã trả chưa). Lịch sử thao tác của đơn nằm ở `booking_history`, giữ ô giờ nằm ở `slot_claims`.
Mở: `db/schema.sql` (`CREATE TABLE bookings`).

**7. Hai người đặt cùng một giờ thì sao?**
Chỉ một người được. Database có khoá duy nhất cho (sân, giờ) với đơn đang giữ chỗ, nên người đến sau bị báo giờ vừa có người khác đặt, không bị đặt trùng.
Mở: `db/schema.sql` (`uq_booking_slot`), `src/services/bookingCore.js`.

**8. File `.env` để làm gì, vì sao không đưa lên GitHub?**
`.env` chứa cấu hình riêng của từng máy: tên và mật khẩu MySQL, khoá ký phiên đăng nhập (`SESSION_SECRET`). Mật khẩu và khoá không được công khai, nên `.env` nằm trong `.gitignore`; repo chỉ có `.env.example` là bản mẫu rỗng giá trị thật.
Mở: `.env.example`, `.gitignore`, `src/config.js`.

**9. Khác nhau giữa Local và Production?**
Local: chạy trên máy mình, MySQL của máy mình, địa chỉ `http://localhost:3000`, có thể bật công cụ demo. Production: chạy trên VPS trong Docker, MySQL riêng trên VPS, có HTTPS, cookie phiên chỉ gửi qua HTTPS, và server từ chối khởi động nếu khoá còn là giá trị mẫu.
Mở: `src/config.js`, `src/productionCheck.js`, `src/app.js` (`production`), `docs/DEPLOY-API.md`.

**10. Vì sao đặt sân online là chuyển khoản? Khi nào được trả tại sân?**
Web không giữ tiền: khách chuyển thẳng vào tài khoản của chủ sân (có mã QR theo đơn) rồi chủ sân hoặc ngân hàng báo đã nhận. Nếu chủ sân bật "Cho khách chọn Trả tại sân" thì khách có thể chọn trả tiền mặt tại sân; đơn kiểu này luôn chờ chủ sân đồng ý, và sau khi được đồng ý thì không có mã QR, chủ sân bấm "Đã nhận tiền" khi nhận tiền.
Mở: `docs/PRD.md` (luật R8, R17, R19), cột `pay_method` bảng `bookings`.

**11. Ai được làm gì (khách, chủ sân, quản trị)?**
Tài khoản có một vai trò (`customer`, `owner`, `admin`) lưu ở cột `role` bảng `users`. Mỗi địa chỉ API khai báo vai trò được vào; sai vai trò thì server trả lỗi 403.
Mở: `src/middleware/auth.js` (`requireRole`), `db/schema.sql` (bảng `users`).

**12. Làm sao biết thao tác thay đổi dữ liệu là của đúng người dùng, không bị giả mạo?**
Mọi thao tác ghi (POST/PUT/DELETE) phải kèm mã CSRF riêng của phiên đăng nhập; thiếu hoặc sai thì server từ chối. Trình duyệt lấy mã này ở `/api/auth/csrf`.
Mở: `src/middleware/csrf.js`, `js/api.js`.

**13. Bấm "Đặt sân" hai lần có ra hai đơn không?**
Không. Mỗi lần đặt có một khoá chống trùng (`idempotencyKey`); gửi lại cùng khoá thì server trả lại đơn cũ, và cột này còn có khoá duy nhất trong database.
Mở: `js/venue.js` (`submitBooking`), `src/services/bookingCore.js` (`idempotencyKey`), `db/schema.sql` (`uq_booking_idem`).

**14. Vì sao có "prototype" và dữ liệu giả?**
Bản prototype/bản tĩnh chạy không cần server hay MySQL, dùng dữ liệu giả lưu ngay trong trình duyệt, để xem giao diện nhanh. Khi Express phục vụ giao diện (`npm start`) thì giao diện tự chuyển sang dùng server thật và MySQL.
Mở: `js/mode.js`, `js/api.js` (hằng `MODE`), `src/app.js` (đoạn `/js/mode.js`).

**15. Dữ liệu mẫu ở đâu ra, tài khoản demo là gì?**
Lệnh `npm run setup` (lần đầu) hoặc `npm run db:reset` (nạp lại, xóa dữ liệu trên máy) nạp sân, tài khoản và đơn mẫu vào MySQL; bên trong chúng nạp mẫu bằng cùng đoạn mã với `npm run db:seed`. Mật khẩu của tài khoản mẫu là mật khẩu công khai (Matkhau@123), không phải bí mật. Trang đăng nhập (chạy `npm start`) có khung "Tài khoản demo dùng chung, mật khẩu Matkhau@123" với hai nút bấm nhanh: **Khách hàng** (khach1@datsan.local) và **Chủ sân** (chusan2@datsan.local). Tài khoản **quản trị** không có nút (cố ý không lộ ra web): gõ tay `admin@datsan.local` với cùng mật khẩu; các tài khoản này nằm trong `mock/users.json`.
Mở: `scripts/db-seed.js`, `src/seed/`, `mock/users.json`.

**16. Luật giữ chỗ 15 phút nằm ở đâu?**
Là hằng số trong code (`holdMinutes: 15`), không đặt trong `.env`, để máy nào chạy cũng cùng luật.
Mở: `src/rules.js`.

**17. Làm sao biết code chạy đúng?**
Có bộ kiểm thử tự động cho server (`npm test`, cần MySQL kiểm thử riêng) và kiểm thử mở trình duyệt thật bằng Playwright (`npm run e2e:all`).
Mở: `tests/`, `e2e/`, `package.json` (mục `scripts`).

---

### Danh sách ⚠ cần xác nhận trước buổi demo
- Câu 2 (Railway): lý do thật chọn VPS Hostinger / không dùng Railway. Chỉ anh Đạt biết; repo không ghi.
