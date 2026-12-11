# Kịch bản demo 5–7 phút khi thầy gọi

Cho bạn không chuyên kỹ thuật. Mỗi bước có **Nói:** (đọc to được) và **Bấm:** (làm gì trên máy). Không cần nhớ gì ngoài tài liệu này.
Đọc kỹ một lần và tập một lần trước hôm demo; lần đầu tập mất khoảng 15 phút, về sau chạy trôi trong 5–7 phút.

Kịch bản chỉ dùng **bản chạy thật `npm start` với MySQL** (không dùng `npm run prototype`, đó là bản dữ liệu giả không có MySQL). Tài khoản dưới đây chỉ đúng ở bản Local trên máy bạn.

Cái được chọn để demo: màn **Lịch sân** của chủ sân (`owner-schedule.html`).
- **Thêm** = chặn một giờ (ví dụ bảo trì sân): thêm một dòng vào bảng `blocks`.
- **Xóa** = bỏ chặn giờ đó: xóa hẳn dòng khỏi bảng `blocks` (xóa thật, đúng nghĩa).
- **Sửa** = đổi phần "Giới thiệu" của sân ở màn **Cài đặt sân** (`owner-settings.html`): cập nhật cột `description` của bảng `venues`.

Vì sao chọn: màn này làm được ở **mọi ngày giờ** (dùng ngày mai, nên lúc khuya hết giờ hôm nay vẫn được; web tự mở ngày mai khi hôm nay đã hết giờ), không đụng tiền, không gửi mail, không phụ thuộc mã đơn hay giờ cụ thể trong dữ liệu mẫu, và mỗi thao tác thấy ngay một dòng đổi trong MySQL.

## Chuẩn bị tối hôm trước

1. Cắm sạc, tắt chế độ ngủ. Nối mạng cũng được nhưng demo **không cần mạng**.
2. Mở VS Code ở thư mục dự án, mở terminal, chạy `npm run check`: phải ra 6 dòng `[OK]`. Có dòng `[LOI]` thì làm theo "Cách sửa" ngay dưới nó (xem `docs/CHAY-LOCAL.md`).
3. Muốn dữ liệu sạch như ban đầu: `npm run db:reset`, gõ `XOA` rồi Enter (xóa dữ liệu trên máy bạn rồi nạp lại dữ liệu mẫu; làm trước demo, không làm trong lúc demo).
4. Chạy thử toàn bộ kịch bản này một lần. Lần đầu dùng Git trên máy: chạy hai lệnh sau một lần (đổi tên và email của bạn), không thì lúc commit Git sẽ báo "Please tell me who you are":

   ```
   git config --global user.name "Tên của bạn"
   git config --global user.email "email-cua-ban@example.com"
   ```
5. Mở sẵn MySQL Workbench, nối vào MySQL của máy (xem bước 4), kiểm tra nối được. Đóng bớt chương trình nặng.
6. Chép sẵn các câu SQL ở bước 4 vào một tệp ghi chú.

## 1. Khởi động

**Nói:** "Web của nhóm em chạy trên máy này: server Node.js và cơ sở dữ liệu MySQL cài ngay trên máy."
**Bấm:** làm đúng mục **"Khởi động khi thầy gọi"** ở đầu `docs/CHAY-LOCAL.md` (mở VS Code, kiểm MySQL đang chạy, `npm start`). Thấy dòng `GGO chạy tại http://localhost:3000` là xong; mở http://localhost:3000 trong trình duyệt.

## 2. Đăng nhập

**Nói:** "Em đăng nhập bằng tài khoản chủ sân. Mật khẩu được băm bằng bcrypt và lưu trong bảng `users`, không lưu mật khẩu thật."
**Bấm:** nút **Đăng nhập** góc phải trên > email `chusan1@datsan.local`, mật khẩu `Matkhau@123` > Đăng nhập. (Trang đăng nhập có nút bấm nhanh **Chủ sân**, nhưng nút đó là tài khoản chusan2; kịch bản này viết theo chusan1 nên hãy gõ tay như trên.)

## 3. Thêm, sửa, xóa

### 3a. Thêm: chặn một giờ

**Nói:** "Chủ sân báo bảo trì sân một giờ vào ngày mai, nên khóa giờ đó, khách sẽ không đặt được."
**Bấm:**
1. Menu **Lịch sân** (hoặc địa chỉ http://localhost:3000/owner-schedule).
2. Bấm nút ngày có chữ **Mai** (ngày mai).
3. Bấm một ô **Trống** bất kỳ (ô trắng, ví dụ ô đầu tiên).
4. Trong hộp hiện ra bấm **Chặn giờ (sửa sân, sự kiện)**.
5. Ô "lý do" gõ `Bảo trì mặt sân`, bấm **Chặn lịch**. Ô đó đổi thành **Đã chặn**.

### 4a. Cho thầy xem trong MySQL: dòng vừa thêm

Làm bước 4 ngay đây (cách mở Workbench ở mục 4), chạy:

```sql
USE football_booking;
SELECT id, court_id, start_at, end_at, reason, created_at
FROM blocks ORDER BY id DESC LIMIT 3;
```

**Nói:** "Dòng trên cùng là khóa giờ em vừa tạo: `reason` là lý do em gõ, `start_at`/`end_at` là giờ bị khóa, `court_id` là sân con."
Muốn thêm: nhìn số `id` ở dòng trên cùng của kết quả trên (ví dụ 57), rồi chạy câu dưới, **đổi 57 thành số của bạn**:

```sql
SELECT court_id, start_at, block_id FROM slot_claims WHERE block_id = 57 ORDER BY start_at;
```

**Nói:** "Mỗi ô giờ bị khóa là một dòng trong `slot_claims`, cột `block_id` trỏ về đúng khóa giờ này. Đặt sân cũng ghi vào bảng này, và mỗi sân một giờ chỉ có đúng một dòng nên không đặt trùng được." Số dòng ra bằng số ô giờ trong khoảng đã chặn.

### 3b. Sửa: đổi phần giới thiệu sân

**Nói:** "Chủ sân sửa phần giới thiệu của sân."
**Bấm:** menu **Cài đặt sân** > bấm dòng **Thông tin sân** để mở > ô **Giới thiệu**: thêm vào cuối câu ` (đã sửa khi demo)` > bấm **Lưu thông tin sân**. Hiện thông báo đã lưu.

### 4b. Cho thầy xem: dòng vừa sửa

```sql
USE football_booking;
SELECT id, name, description, updated_at
FROM venues ORDER BY updated_at DESC LIMIT 1;
```

**Nói:** "Cột `description` đã đổi, `updated_at` là giờ vừa sửa. Chỉ một dòng của bảng `venues` bị cập nhật."
Bấm lại ⚡ trong Workbench để chạy lại câu SQL sau mỗi thao tác.

### 3c. Xóa: bỏ chặn giờ

**Nói:** "Khi sân sửa xong, chủ sân bỏ chặn để khách đặt lại được."
**Bấm:** menu **Lịch sân** > ngày **Mai** > bấm ô **Đã chặn** vừa tạo > bấm **Bỏ chặn**. Ô trở lại **Trống**.

### 4c. Cho thầy xem: dòng đã biến mất

Chạy lại câu SELECT ở 4a: dòng khóa giờ **không còn**. Chạy lại câu `slot_claims` với đúng số `id` cũ: **không ra dòng nào** (các dòng chiếm ô giờ bị xóa theo).

**Nói:** "Ở bước này web xóa thật khỏi MySQL."

**Nếu thầy hỏi "sao đơn đặt sân không có nút xóa?"** Trả lời thật: web **không xóa cứng** đơn đặt sân. Đơn bị **hủy** thì chuyển trạng thái sang đã hủy và vẫn giữ trong bảng `bookings` kèm lịch sử ở `booking_history`, vì đơn liên quan tiền (hoàn tiền, đối soát) và cần truy vết ai làm gì lúc nào. Chỉ những thứ không liên quan tiền như khóa giờ thì xóa thật.

## 4. Mở MySQL Workbench

**Nói:** "Đây là cùng một database mà web đang dùng, em mở bằng công cụ riêng để chứng minh dữ liệu thật sự nằm trong MySQL."
**Bấm:**
- Mở **MySQL Workbench**. Trong màn hình chính bấm ô kết nối (thường tên bắt đầu bằng **Local instance MySQL**, kèm số phiên bản tùy bản đã cài; nếu chưa có: bấm dấu **+** cạnh "MySQL Connections", Hostname `127.0.0.1`, Port `3306`, Username `root`, bấm **OK**).
- Nhập mật khẩu root (cái bạn đặt lúc cài MySQL, cũng nằm trong `.env`, dòng `DB_PASSWORD`; đừng mở `.env` trước mặt thầy vì có mật khẩu).
- Bấm biểu tượng **tờ giấy có chữ SQL** (New SQL tab), dán câu SQL, bấm biểu tượng **tia chớp ⚡** (hoặc `Ctrl+Enter`; Mac `Cmd+Enter`). Kết quả hiện ở bảng dưới.
- Chỉ dùng câu `SELECT` như trên. Các câu SQL chỉ đọc, an toàn.

Giờ trong kết quả là giờ Việt Nam.

## 5. Đổi màu hoặc font

**Nói:** "Toàn bộ màu và font của giao diện khai báo thành biến ở đầu một tệp CSS, nên đổi một dòng là đổi toàn site."
**Bấm:**
1. Trong VS Code mở tệp `css/app.css`. Tìm (bấm Ctrl+F) chữ `--lime-400` (dòng 14, `css/app.css:14`). Màu hiện tại là vàng chanh `#d9f23d`.
2. Đổi thành màu cam: `--lime-400: #ff7a1a;` rồi lưu (`Ctrl+S`).
3. Qua trình duyệt, tải lại không dùng bộ nhớ đệm: `Ctrl+Shift+R` (Windows) hoặc `Cmd+Shift+R` (Mac). Các nút màu vàng chanh (ví dụ **Tìm sân trống** ở trang chủ) đổi sang cam.

Làm bằng font: dòng 50 (`css/app.css:50`), thêm chữ Georgia và dấu phẩy ngay sau `--font-body: ` (thành `--font-body: Georgia, 'Archivo', ...`), lưu, tải lại: chữ chuyển sang kiểu có chân.

**Trả lại (rất quan trọng, làm xong phần 6 hãy trả):** xem cuối bước 6.

## 6. Commit rồi push (không đụng nhánh chính)

**Nói:** "Em làm trên một nhánh riêng tên `tap-` cộng tên em để không ảnh hưởng nhánh chính, rồi commit và push nhánh đó lên GitHub."

Điều kiện: bạn đã được mời làm cộng tác viên, đã nhận lời mời và đã push thử nhánh tập một lần trước hôm thi (danh sách kiểm ở đầu bài (e) trong `docs/BAI-TAP-DUOT.md`). Chưa làm thì xem "Đường dự phòng" cuối bước này.

Từng tập bài Git (hoặc demo) rồi mà chưa dọn: chạy mục "Bắt đầu sạch" của bài (e) trước, không thì Git báo nhánh hoặc remote đã tồn tại.

**Bấm** (terminal ở VS Code, đang đứng trong thư mục dự án, đã sửa `css/app.css` ở bước 5; thay `an` bằng tên của bạn, viết thường, không dấu):

```
git switch -c tap-an
git status --short
git add css/app.css
git commit -m "Tap demo: doi mau nhan"
git push -u origin tap-an
git ls-remote --heads origin "tap-*"
```

- `git status --short` chỉ được hiện đúng một dòng `M css/app.css`. Nếu hiện thêm tệp khác thì **dừng**, chỉ `git add` đúng tệp `css/app.css`.
- Dòng cuối in ra một dòng có chữ refs/heads/tap-an: nhánh đã lên GitHub.
- Sau chữ `origin` luôn là một tên `tap-...`, **không bao giờ `main`**.

Thầy bảo **"giờ pull về và xử lý xung đột"**: các lệnh nằm ở mục e4 và e5 của `docs/BAI-TAP-DUOT.md` (đã tập ở nhà; mở file đó ra làm theo, không cần nhớ). Thầy bảo **"mở Pull Request"**: mục "Pull Request tập" cùng file, mở từ `tap-an` vào `main`, không bấm gộp.

**Nếu thầy bảo push thẳng `main`:** "Nhánh chính là bản chung cả nhóm đang dựa vào, nên nhóm quy ước không ai push thẳng. Mọi thay đổi đi qua nhánh riêng và Pull Request để người khác xem trước khi gộp. Em xin demo trên nhánh `tap-an`; nếu thầy muốn đổi quy ước thì em cần hỏi trưởng nhóm." Không tự push `main` dù thầy nhắc lại; nói với thầy rằng quyết định đó nằm ở nhóm.

**Đường dự phòng (mất mạng, hoặc báo `Permission denied` / `403` / `Repository not found`):** nói thật "máy em chưa được cấp quyền (hoặc đang mất mạng), em demo trên kho thử có cùng lệnh", rồi dựng kho thử và đẩy vào đó: `git init --bare ../ggo-push-thu.git`, `git remote add thu ../ggo-push-thu.git`, `git push -u thu tap-an` (thư mục ggo-push-thu.git sẽ nằm cạnh dự án). Từ đó mọi lệnh y hệt, chỉ đổi `origin` thành `thu` (chi tiết ở mục "Đường dự phòng" của bài (e)). Kho thử không có trang Pull Request.

**Hoàn tác tất cả (làm ngay sau demo):** dọn nhánh tập đúng như mục "Hoàn tác bài (e)" của `docs/BAI-TAP-DUOT.md` (đóng PR nếu có, xóa nhánh `tap-an` trên GitHub, xóa nhánh trên máy, nếu có dùng kho thử thì gỡ remote `thu` và xóa thư mục `ggo-push-thu.git`). Hai thứ nữa:

- `css/app.css` trở về màu cũ khi bạn `git switch main` rồi xóa nhánh (kiểm: dòng 14 lại là `#d9f23d`).
- Nếu đã đổi màu mà chưa commit: `git checkout -- css/app.css` đưa tệp về như cũ.
- Dữ liệu demo (khóa giờ đã xóa, mô tả sân vừa sửa): chạy `npm run db:reset` (gõ `XOA`) để trả dữ liệu về ban đầu.

## Nếu hỏng giữa chừng

| Gặp | Làm |
|---|---|
| Trang không mở, hoặc "không kết nối được" | Terminal mới, `npm run check`, đọc dòng `[LOI]` đầu tiên và làm theo "Cách sửa". Cổng 3000 bận hoặc MySQL chưa bật là hai lỗi hay gặp. |
| Web chạy nhưng dữ liệu lạ/lộn xộn | `npm run db:reset`, gõ `XOA`, rồi `npm start` lại. Mất khoảng một phút, nói với thầy "em nạp lại dữ liệu mẫu". |
| Hết ô Trống ở ngày mai | Chọn ngày kế tiếp trong dãy nút ngày. |
| Workbench không nối được | MySQL chưa bật (xem "Khởi động khi thầy gọi"); hoặc gõ sai mật khẩu root. Nói "em sẽ cho thầy xem bằng cách khác" và chạy `npm run check`: dòng nối MySQL ghi tên database và số tài khoản, sân, lịch đặt đếm trực tiếp từ MySQL. |
| Bấm nút mà không thấy gì | Nhấn `Ctrl+Shift+R` (Mac `Cmd+Shift+R`). Vẫn không được thì đăng xuất rồi đăng nhập lại. |
| Git báo lỗi | Đọc dòng cuối. "Please tell me who you are" nghĩa là chưa chạy hai lệnh `git config` ở phần chuẩn bị. Không biết sửa: bỏ qua bước 6 và nói thật, các bước 1 đến 5 vẫn đủ. |

Câu thầy có thể hỏi và cách trả lời: `docs/HOI-DAP.md`. Bản đồ thư mục code: `docs/BAN-DO-CODE.md`.
