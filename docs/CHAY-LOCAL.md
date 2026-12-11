# Chạy web GGO trên máy của bạn (Local)

Tài liệu cho người **không rành kỹ thuật**: cài một lần, về sau chỉ vài bước để bật web và demo.
Chạy bằng **`npm start`** (web thật + MySQL). **Không dùng `npm run prototype`** khi demo hoặc kiểm thử: lệnh đó chỉ là bản dữ liệu mẫu giả, không có MySQL nên không phản ánh web thật.

Ba lệnh dùng xuyên suốt (đều chạy trong terminal ở thư mục dự án):

| Lệnh | Việc làm |
|---|---|
| `npm run setup` | Lần đầu: hỏi thông tin MySQL, tạo database, tạo `.env`, nạp dữ liệu mẫu. Chạy lại lần hai **không xóa dữ liệu, không ghi đè `.env`**. |
| `npm run check` | Vài giây: báo từng mục đạt/không đạt kèm cách sửa (Node, `.env`, MySQL, dữ liệu, cổng 3000). |
| `npm run db:reset` | Xóa toàn bộ dữ liệu trên máy rồi nạp lại dữ liệu mẫu. Phải gõ `XOA` để xác nhận. |

---

## Khởi động khi thầy gọi

Đã cài xong từ trước. Làm lần lượt:

### Windows

1. Mở VS Code, chọn **File > Open Folder** và mở thư mục dự án.
2. Kiểm tra MySQL đang chạy: bấm `Win + R`, gõ `services.msc`, tìm dịch vụ có tên **bắt đầu bằng chữ MySQL** (tên chính xác phụ thuộc bản đã cài, thường kèm số phiên bản, ví dụ MySQL80 cho bản 8.0; tác giả chưa kiểm tên từng bản trên Windows thật). Cột Status phải là **Running**. Nếu không: bấm chuột phải > **Start**. Có nhiều dịch vụ có chữ MySQL thì chọn cái bạn vừa cài và bấm Start. (Dịch vụ tên MariaDB hoặc của XAMPP không dùng được.)
3. Trong VS Code, mở terminal (**Terminal > New Terminal**, hoặc `Ctrl + ``) rồi gõ `npm run check`. Nếu có dòng `[LOI]`, làm theo "Cách sửa" ngay dưới dòng đó.
4. Gõ `npm start`. Thấy dòng `GGO chạy tại http://localhost:3000` thì mở trình duyệt vào http://localhost:3000, đăng nhập `khach1@datsan.local` / `Matkhau@123`.

### Mac

1. Mở VS Code, chọn **File > Open Folder** và mở thư mục dự án.
2. Kiểm tra MySQL: **System Settings > MySQL**, phải ghi "MySQL Server is running". Nếu không: bấm **Start MySQL Server**. (Cách khác trong terminal: `sudo /usr/local/mysql/support-files/mysql.server start`.)
3. Trong VS Code, mở terminal (**Terminal > New Terminal**, hoặc `Ctrl + ``) rồi gõ `npm run check`. Có dòng `[LOI]` thì làm theo "Cách sửa".
4. Gõ `npm start`, mở http://localhost:3000, đăng nhập `khach1@datsan.local` / `Matkhau@123`.

Dừng web: bấm `Ctrl + C` trong terminal đang chạy.

Tài khoản demo (mật khẩu chung `Matkhau@123`): khách `khach1@datsan.local`, chủ sân `chusan1@datsan.local`, quản trị `admin@datsan.local`. (Trang đăng nhập có hai nút bấm nhanh, Khách hàng và Chủ sân; nút Chủ sân đăng nhập bằng `chusan2@datsan.local`, nút không có cho quản trị.) **Chỉ đúng ở bản Local trên máy bạn.** Web thật đang chạy trên mạng dùng tài khoản và mật khẩu khác; đừng thử các tài khoản này ở đó.

### Sửa nhanh

| Gặp | Cách sửa |
|---|---|
| Cổng 3000 đang bận | Có thể web đang chạy ở terminal khác: đóng terminal đó (hoặc `Ctrl + C`). Hoặc đổi `PORT=3001` trong `.env` rồi mở http://localhost:3001. `npm run check` cho biết web GGO hay chương trình khác đang chiếm. Máy chậm hoặc web đang bận có thể trả lời lâu: `check` chờ tới 6 giây rồi mới kết luận; nếu vẫn báo "chương trình khác" mà bạn biết web đang chạy, mở http://localhost:3000 xem có ra trang GGO không rồi chạy `npm run check` lại. |
| Không nối được MySQL | MySQL chưa bật (bước 2 ở trên). Nếu vừa khởi động lại máy thì cũng phải bật lại. |
| `Cannot find module ...` sau khi kéo code mới (`git pull`) | Chạy `npm install` rồi `npm start` lại. |
| Muốn dữ liệu sạch như ban đầu | `npm run db:reset`, gõ `XOA`. |
| Không rõ lỗi gì | `npm run check`: đọc dòng `[LOI]` đầu tiên và làm theo. |

---

## Cài đặt lần đầu

Dự kiến **15 đến 20 phút** (phần lớn là chờ tải). Mỗi bước có cách kiểm tra. Chỗ có `[ẢNH SẼ BỔ SUNG: ...]` là ảnh chụp màn hình chưa có sẵn (sẽ thêm sau khi chụp trên máy Windows và Mac thật); chưa có ảnh thì cứ làm theo chữ mô tả ngay trên đó, đủ để làm đúng, không phải lỗi hiển thị.

### Bước 1. Cài phần mềm

Cài theo thứ tự, chọn mặc định ("Next" hết) trừ chỗ có ghi chú.

| Phần mềm | Tải ở | Ghi chú |
|---|---|---|
| Visual Studio Code | https://code.visualstudio.com | |
| Node.js **LTS** (từ 20 trở lên) | https://nodejs.org | Chọn nút LTS. Windows: để nguyên mục "Add to PATH". |
| MySQL Community + MySQL Workbench | https://dev.mysql.com/downloads/installer/ (Windows), https://dev.mysql.com/downloads/mysql/ (Mac) | Nên chọn **8.4 LTS** hoặc **8.0**. Bản **9.7** cũng đã chạy thử được. Bản khác chưa thử: `npm run setup`/`check` sẽ báo "chưa được thử" nhưng thường vẫn chạy. Bản 5.7 và **MariaDB** (kể cả của XAMPP) **không dùng được**.  Khi cài hỏi mật khẩu cho tài khoản **root**: đặt một mật khẩu dễ nhớ và **ghi lại**, lát nữa dùng. Kiểu xác thực chọn mặc định ("Use Strong Password Encryption"). Windows: **giữ nguyên tên dịch vụ** mà trình cài đề nghị (đừng sửa), **ghi lại tên đó** để tìm trong `services.msc`, và bật "Start the MySQL Server at System Startup". |
| Git | https://git-scm.com (Mac: gõ `git --version` trong Terminal, máy tự đề nghị cài) | |

[ẢNH SẼ BỔ SUNG: màn hình đặt mật khẩu root khi cài MySQL]

**Kiểm tra:** mở VS Code, mở terminal (**Terminal > New Terminal**) và gõ:

```
node -v
git --version
```

`node -v` phải ra `v20` trở lên. Riêng MySQL: Windows xem `services.msc` có dịch vụ tên bắt đầu bằng MySQL (tên đã ghi lúc cài) đang Running; Mac xem System Settings > MySQL.

### Bước 2. Lấy code về

Trong terminal của VS Code (hoặc PowerShell/Terminal), đi tới thư mục bạn muốn để dự án rồi:

```
git clone https://github.com/danhbui31241021966-UEH/ecommerce-football-booking.git ggo
cd ggo
```

Repo đang để **công khai** nên lệnh clone không hỏi đăng nhập. Chỉ khi cần **đẩy code lên** (`git push`) mới cần tài khoản GitHub đã được mời làm cộng tác viên: lúc `push`, Git sẽ mở cửa sổ đăng nhập GitHub (Windows: cửa sổ "Git Credential Manager"; Mac: cửa sổ trình duyệt hoặc hỏi tên và mã truy cập). Nếu báo `Permission denied` hoặc `403`/`Repository not found` khi push, bạn chưa được mời (hoặc chưa chấp nhận lời mời trong email GitHub): nhờ chủ repo mời lại.

Rồi trong VS Code: **File > Open Folder** > chọn thư mục `ggo`, mở terminal mới (nó sẽ đứng sẵn trong thư mục dự án).

**Kiểm tra:** gõ lệnh dir (Windows) hoặc lệnh ls (Mac). Thấy `package.json`, `src`, `docs`.

### Bước 3. Cài thư viện

```
npm install
```

Chờ 1 đến 3 phút. **Kiểm tra:** cuối cùng có dòng kiểu `added ... packages`, không có chữ `ERR!` màu đỏ.

### Bước 4. Một lệnh làm hết: `npm run setup`

```
npm run setup
```

Lệnh hỏi lần lượt (bấm Enter để lấy giá trị trong ngoặc):

- Địa chỉ MySQL (`127.0.0.1`), cổng (`3306`), tên tài khoản (`root`)
- **Mật khẩu root** (bước 1; gõ sẽ không hiện chữ, đó là bình thường)
- Tên database (`football_booking`): lệnh tự tạo nếu chưa có

Rồi nó tự tạo tệp `.env` (kèm khóa phiên ngẫu nhiên), tạo bảng, nạp dữ liệu mẫu. **Kiểm tra:** cuối cùng có dòng dạng `Xong: <số> tài khoản, <số> sân, <số> lịch đặt mẫu` (các số do máy đếm lại trong database; lịch đặt mẫu dựng theo ngày nên số này có thể khác giữa các lần và các máy, không phải lỗi) và phần "Bước tiếp theo". `npm run check` sẽ in đúng các số đó. Mất vài giây trên máy thật.

[ẢNH SẼ BỔ SUNG: kết quả `npm run setup` thành công]

Sai mật khẩu thì lệnh báo rõ và cho nhập lại (tối đa 3 lần), chưa ghi gì vào `.env`. Lệnh này **an toàn khi chạy lại**: nếu database đã có dữ liệu, nó giữ nguyên và nói rõ; `.env` đã có thì không ghi đè.

Bạn **không cần** tự sửa `.env` hay tự tạo database. Web chạy được mà không cần cấu hình mail hay thanh toán (không có trong `.env` nghĩa là tắt).

### Bước 5. Kiểm tra rồi chạy

```
npm run check
npm start
```

`npm run check` phải ra 6 dòng `[OK]` và "Tất cả đạt". `npm start` in `GGO chạy tại http://localhost:3000`. Mở địa chỉ đó trong trình duyệt, đăng nhập `khach1@datsan.local` / `Matkhau@123`.

Ảnh mẫu "đúng trông thế này" (chụp từ bản dựng đúng các bước trên):

![Trang chủ khi chưa đăng nhập](anh-chay-local/01-trang-chu.jpg)

![Sau khi đăng nhập khách: thanh trên có "Lịch đặt của tôi" và chữ cái tên bạn](anh-chay-local/02-sau-dang-nhap.jpg)

![Trang đăng nhập: khung "Tài khoản demo dùng chung" có hai nút Khách hàng và Chủ sân](anh-chay-local/04-trang-dang-nhap.jpg)

Xong. Lần sau chỉ cần phần **Khởi động khi thầy gọi** ở đầu tài liệu.

---

## Lỗi thường gặp khi cài

| Dấu hiệu | Nguyên nhân và cách sửa |
|---|---|
| `Không nối được MySQL ... ECONNREFUSED` | MySQL chưa chạy. Windows: `services.msc` > dịch vụ có tên bắt đầu bằng MySQL (tên ghi lúc cài) > Start. Mac: System Settings > MySQL > Start. |
| Cổng 3306 đang bận (cài MySQL báo lỗi, hoặc có hai MySQL) | Máy đã có một MySQL khác (XAMPP, MariaDB, bản cũ) đang giữ cổng 3306. Tắt cái cũ (XAMPP: bấm Stop ở MySQL), hoặc gỡ nó. Nếu muốn giữ cả hai, đổi cổng MySQL mới (ví dụ 3307) và khi `npm run setup` hỏi cổng thì gõ 3307. |
| `Database "..." đang có bảng mà GGO không nhận ra là do GGO dựng` | Tên database bạn gõ (hoặc trong `.env`) đã có bảng của môn học/dự án khác. Lệnh **không xóa gì** và dừng lại để bảo vệ dữ liệu đó. Dùng một tên chưa có, ví dụ `football_booking` (sửa `DB_NAME` trong `.env`, hoặc xóa `.env` rồi chạy lại `npm run setup`). `npm run db:reset` cũng từ chối database như vậy, dù bạn có gõ XOA. |
| `Đây là MariaDB` | Máy đang nối vào MariaDB (thường là của XAMPP) chứ không phải MySQL. Tắt MySQL/MariaDB của XAMPP, hoặc đổi cổng MySQL mới của bạn sang 3307 và gõ 3307 khi `setup` hỏi cổng. |
| `MySQL từ chối tài khoản "root"` | Sai mật khẩu. Đó là mật khẩu root đặt lúc cài MySQL, **không phải** mật khẩu đăng nhập Windows/Mac. Quên mật khẩu: cài lại MySQL hoặc đặt lại bằng MySQL Workbench. |
| `node` không nhận ra (`'node' is not recognized`) | Node chưa cài hoặc chưa nằm trong PATH. Cài lại Node, **đóng hẳn VS Code rồi mở lại** (terminal cũ chưa biết có Node). |
| Báo Node quá cũ (`npm run check` hoặc `setup` nói cần Node 20 trở lên) | Cài Node **LTS** mới từ nodejs.org, đóng và mở lại VS Code. |
| PowerShell chặn script: `running scripts is disabled on this system` | Trong VS Code đổi terminal sang **Command Prompt** (mũi tên cạnh dấu `+` của terminal > Command Prompt), hoặc chạy một lần trong PowerShell: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, trả lời `Y`. |
| `Cổng 3000 đang bị chương trình khác dùng` | Xem bảng "Sửa nhanh" ở trên. Windows xem ai đang dùng: `netstat -ano \| findstr :3000`. |
| `npm run check` báo `DB_HOST là ... không phải máy này` | Bản Local chỉ cho phép MySQL trên chính máy bạn (cố ý, để không bao giờ chạm vào máy chủ thật). Đặt `DB_HOST=127.0.0.1` trong `.env`. |
| `Terminal đang đặt sẵn biến DB_NAME khác với .env` | Có biến môi trường trong terminal đè lên `.env`. Mở terminal mới, hoặc xóa biến đó. |
| Chữ tiếng Việt trong dữ liệu bị lỗi dấu | Không xảy ra với `npm run setup` (database tạo sẵn `utf8mb4`). Nếu bạn tự tạo database ở Workbench, hãy để lệnh `npm run setup` tạo, hoặc chọn collation `utf8mb4_0900_ai_ci`. |
| Giờ đặt sân lệch | Không cần chỉnh múi giờ MySQL hay Windows: web tự đặt múi giờ Việt Nam cho từng kết nối. |
| Muốn làm lại từ đầu | Xóa tệp `.env`, rồi `npm run db:reset` (xóa dữ liệu) hoặc xóa database trong Workbench, rồi `npm run setup`. |

---

## Ghi chú kỹ thuật (cho người đọc code)

- Phiên bản MySQL đã chạy thử đủ (cài, nạp mẫu, `npm start`, đăng nhập 3 vai): 8.0.46, 8.4.13, 9.7.4. Đặt trong `scripts/local/lib.js` (`TESTED_MYSQL`); thêm bản mới sau khi thử.
- Nhận ra database của GGO bằng **dấu do chính đường khởi tạo của dự án ghi lại**, không bằng hình dạng bảng (hình dạng bảng là thứ người học được dạy sửa). Ba lệnh chỉ ghi vào một database khi: (1) chưa có bảng nào; hoặc (2) có bảng `schema_migrations` chứa ít nhất một tên bước nâng cấp có trong `db/migrations` (`applySchema` ghi các tên này khi dựng; `npm run setup`, `npm run db:reset` và `npm run db:init` đều đi qua nó); hoặc (3) mọi bảng đều chưa có dòng nào và mọi tên bảng đều là tên bảng của GGO (đọc từ `db/schema.sql`, chỉ so tên; dựng dở, không có gì để mất). Còn lại thì từ chối, không ghi gì, không xóa bảng nào, kể cả database chỉ có bảng rỗng của dự án khác. Hệ quả: database GGO dựng từ trước khi có bảng `schema_migrations` (máy lập trình viên cũ) bị từ chối; muốn dùng tiếp thì đổi `DB_NAME` sang tên mới, hoặc nếu chấp nhận xóa nó thì chạy `npm run db:init` rồi `npm run db:seed` (hai lệnh này không có kiểm tra).
- `npm run setup` và `npm run db:reset` dùng lại đúng `scripts/db-init.js` (`applySchema`: xóa mọi bảng, nạp `db/schema.sql`, ghi nhận migration) và `src/seed` (`resetDemo`). Riêng `npm run db:init` và `npm run db:seed` gọi trực tiếp **xóa dữ liệu không hỏi**; người mới nên dùng `setup`/`db:reset`.
- Bản Local từ chối chạy nếu `DB_HOST` không phải máy này, tên database không hợp lệ hoặc là database hệ thống, hoặc `NODE_ENV=production`. Ba lệnh chỉ đọc `.env` của máy; không có đường nào tới database trên máy chủ thật. Không lệnh nào in mật khẩu ra màn hình.
- Tuỳ chọn trong `.env` (thiếu = tắt): `MAIL_*`, `SEPAY_API_KEY`, `SAMPLE_REFRESH`. Công cụ demo `/api/dev/*` cần `ENABLE_DEV_ROUTES=true` (đặt trong `.env`, hoặc `ENABLE_DEV_ROUTES=true npm start` trên Mac).
- Nếu MySQL đã có dữ liệu cũ từ phiên bản trước, `npm run setup` chỉ áp các migration còn thiếu (chỉ thêm, không xóa).
