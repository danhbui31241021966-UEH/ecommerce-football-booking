# Bài tập dượt: năm việc thầy có thể bắt làm tại chỗ

Mỗi bạn tự làm một lần trên máy mình **trước buổi kiểm tra**. Mỗi bài ghi rõ: file và dòng, lệnh, kết quả mong đợi, và **cách hoàn tác** để máy sạch lại. Làm đúng theo chữ là ra đúng kết quả (tác giả đã làm thật từng bài trên bản chạy bằng `npm run setup`).

| Bài | Việc | Mất khoảng |
|---|---|---|
| (a) | Đổi màu và font bằng biến CSS | 5 phút |
| (b) | Thêm một cột mới đi từ database tới giao diện | 30–45 phút (bài khó nhất) |
| (c) | Thêm, sửa, xóa trên giao diện rồi xem dòng đổi trong MySQL Workbench | 10 phút |
| (d) | Lần theo một nút bấm: HTML/JS → Express → câu SQL | 10 phút |
| (e) | Git: nhánh, commit, push, pull, xung đột | 20 phút |

Thời gian là ước tính của người viết, chưa có bạn nào bấm giờ.

## Chuẩn bị chung

1. Máy đã chạy được theo `docs/CHAY-LOCAL.md`: `npm run check` ra 6 dòng `[OK]`.
2. `git status` sạch (không có tệp đang sửa). Nếu chưa sạch, hỏi người phụ trách trước khi tập.
3. Đặt tên và email cho Git một lần (đổi thành của bạn):

   ```
   git config --global user.name "Tên của bạn"
   git config --global user.email "email-cua-ban@example.com"
   ```
4. **Không bài nào yêu cầu push vào nhánh chính (`main`)**: khi tập, mọi thứ ở trên một nhánh riêng. (Ngoại lệ duy nhất là lúc thầy trực tiếp bảo push `main` trong buổi thi: cách làm an toàn nằm ở bước 6 của `docs/KICH-BAN-DEMO.md`, không tập ở đây.) Riêng bài (e) push nhánh tap-<tên> lên GitHub thật và cần được mời làm cộng tác viên **trước hôm thi** (danh sách kiểm ở đầu bài (e)). Làm xong thì hoàn tác.
5. Dữ liệu trên máy là dữ liệu mẫu: lỡ làm hỏng thì `npm run db:reset` (gõ `XOA`) nạp lại. Lệnh này xóa hết dữ liệu trên máy bạn nên chỉ dùng khi chấp nhận mất.
6. Sau mỗi bài sửa file phía server (thư mục `src/`), tắt web (`Ctrl+C` trong terminal đang chạy) rồi `npm start` lại. Sửa file giao diện (thư mục `js/`, tệp `.html`, `.css`) thì chỉ cần tải lại trang bằng `Ctrl+Shift+R` (Mac: `Cmd+Shift+R`).

---

## Bài (a): đổi màu và font bằng biến CSS

**Làm theo mục 5 của `docs/KICH-BAN-DEMO.md`** (đổi `--lime-400` ở `css/app.css:14`, thêm Georgia vào `--font-body` ở `css/app.css:50`). Hai tài liệu dùng chung một cách làm, không chép lại ở đây.

Bài tập thêm phần hiểu, để trả lời thầy "vì sao đổi một dòng mà cả site đổi":

1. Mở `css/app.css`. Đầu tệp có khối `:root { ... }` khai báo biến: `--lime-400: #d9f23d;` nghĩa là "đặt tên `--lime-400` cho màu vàng chanh".
2. Ở những chỗ cần màu đó, tệp không viết mã màu mà viết `var(--lime-400)` ("lấy giá trị của biến"). Trong VS Code bấm `Ctrl+Shift+F`, tìm `--lime-400`: có hàng chục chỗ dùng. Đổi một chỗ khai báo thì mọi chỗ `var(--lime-400)` đổi theo.
3. Font cũng vậy: `--font-body` (dòng 50) được thân trang dùng, mọi chữ kế thừa.

**Kết quả mong đợi:** nút vàng chanh (ví dụ **Tìm sân trống** ở trang chủ) thành màu bạn đặt; sau khi thêm Georgia, chữ có chân. **Hoàn tác:** `git checkout -- css/app.css`, rồi tải lại trang. Kiểm: `git status` không còn `css/app.css`.

---

## Bài (b): thêm một cột mới đi trọn từ database tới giao diện

Ví dụ nhỏ được chọn: thêm cột **`parking_note`** ("ghi chú giữ xe", chữ tối đa 200 ký tự) cho bảng `venues` (sân). Chọn vì: một cột chữ đơn giản, đi đủ ba tầng (database, server, giao diện) mà chỉ sửa **7 file**; có chỗ hiện cho khách xem và chỗ cho chủ sân nhập.

Luồng dữ liệu một cột phải đi qua (xem thêm `docs/BAN-DO-CODE.md`):

```
MySQL (cột) → src/services/venueStore.js (đọc từ DB) → src/services/venueDto.js (trả ra cho giao diện)
            → js/venue.js (khách thấy)        ←  js/owner/settings.js (chủ sân nhập) → src/routes/owner-venues.js (lưu vào DB)
```

Gợi ý làm: mỗi phần xong thì kiểm ngay (có bước "Kiểm" ở mỗi phần). Hãy sửa đúng chỗ như sau.

### Phần 1: database

Có **hai cách** cho phần này; tập cả hai (cách 2 sau khi hoàn tác cách 1). Cả hai đều bắt đầu bằng việc sửa `db/schema.sql`, vì đó là bản mô tả đầy đủ của database.

**1.1. Sửa `db/schema.sql`**, bảng `venues`, thêm một dòng ngay sau dòng `maps_url` (dòng 78).

Trước:
```
  maps_url              VARCHAR(1000) NOT NULL DEFAULT '',
  image_url             VARCHAR(500) NOT NULL DEFAULT '/images/pitch-1.svg',
```
Sau:
```
  maps_url              VARCHAR(1000) NOT NULL DEFAULT '',
  parking_note          VARCHAR(200) NOT NULL DEFAULT '',
  image_url             VARCHAR(500) NOT NULL DEFAULT '/images/pitch-1.svg',
```
`NOT NULL DEFAULT ''` nghĩa là dòng cũ tự có giá trị rỗng, không lỗi.

**Cách 1: máy đã có dữ liệu (giữ dữ liệu, dùng "migration").** tệp schema.sql chỉ dùng khi dựng database mới; database đã có dữ liệu phải được nâng cấp từng bước bằng một tệp trong thư mục `db/migrations`.

1.2. Tạo tệp mới trong `db/migrations` tên **202612120001_venue_parking_note.sql** (tên bắt đầu bằng ngày giờ để xếp thứ tự; chọn số lớn hơn các tệp đang có), nội dung:

```
-- Thêm venues.parking_note (ghi chú giữ xe). Chỉ thêm cột; chạy lại nhiều lần vẫn an toàn.
SET @ggo_cols = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'venues' AND column_name = 'parking_note'
);
SET @ggo_sql = IF(@ggo_cols = 0,
  "ALTER TABLE venues ADD COLUMN parking_note VARCHAR(200) NOT NULL DEFAULT '' AFTER maps_url",
  'SELECT 1');
PREPARE ggo_stmt FROM @ggo_sql;
EXECUTE ggo_stmt;
DEALLOCATE PREPARE ggo_stmt;
```
(Đoạn `IF(@ggo_cols = 0, ...)` là để chạy lại lần hai không báo lỗi "cột đã tồn tại"; các tệp có sẵn trong thư mục đó viết cùng kiểu.)

1.3. Tắt web nếu đang chạy (`Ctrl+C`). Chạy `npm run check`. **Kết quả mong đợi:** một dòng `[LOI] Cấu trúc bảng cũ hơn code (còn 1 bước nâng cấp)` kèm cách sửa `npm run setup`. Đây là hệ thống báo "code đòi cột mới mà database của bạn chưa có".

1.4. Chạy `npm run setup`. **Kết quả mong đợi:** dòng `áp 202612120001_venue_parking_note.sql`, rồi `Đã áp 1 bước nâng cấp schema`, rồi `GIỮ NGUYÊN` (dữ liệu cũ còn đủ). Chạy lại `npm run check`: các mục `[OK]`.

**Cách 2: làm lại từ đầu (xóa dữ liệu trên máy, nạp lại).** Sau khi hoàn tác cách 1 (xem cuối bài), sửa lại `db/schema.sql` như 1.1, **không cần tạo tệp migration**, rồi `npm run db:reset` (gõ XOA). Bảng được dựng lại từ schema.sql nên đã có cột. (Nếu bạn cũng tạo tệp migration, lệnh này tự ghi nhận nó là "đã áp"; `npm run check` vẫn đạt.)

**Kiểm phần 1** (trong MySQL Workbench, cách mở ở `docs/KICH-BAN-DEMO.md` mục 4):

```sql
USE football_booking;
SHOW COLUMNS FROM venues LIKE 'parking_note';
UPDATE venues SET parking_note = 'Gửi xe máy miễn phí, ô tô 10.000đ' WHERE id = 1;
SELECT id, name, parking_note FROM venues WHERE id = 1;
```
Kết quả: có một dòng `parking_note | varchar(200)`; SELECT ra đúng chữ bạn vừa gán. (Dòng `UPDATE` là để có dữ liệu thử cho các phần sau.)

### Phần 2: server đọc cột và trả ra cho giao diện

**2.1. `src/services/venueStore.js`**, hàm `normalizeVenue`, ngay sau dòng `mapsUrl` (dòng 45). Tầng này đổi tên cột kiểu parking_note sang kiểu parkingNote của JavaScript (tự động), bạn chỉ cần "chuyển tiếp" giá trị.

Trước:
```
    mapsUrl: v.mapsUrl,
    imageUrl: v.imageUrl,
```
Sau:
```
    mapsUrl: v.mapsUrl,
    parkingNote: v.parkingNote,
    imageUrl: v.imageUrl,
```

**2.2. `src/services/venueDto.js`**, hàm `toVenueDetail`, ngay sau dòng `mapsUrl` (dòng 54). Đây là "bản trả ra" cho giao diện; không khai báo ở đây thì cột có trong server nhưng giao diện không nhận được.

Trước:
```
    mapsUrl: v.mapsUrl,
    leagues, // giải đã công bố chưa kết thúc của sân (R18)
```
Sau:
```
    mapsUrl: v.mapsUrl,
    parkingNote: v.parkingNote,
    leagues, // giải đã công bố chưa kết thúc của sân (R18)
```

**Kiểm phần 2:** tắt web, `npm start` lại, đăng nhập (hoặc không cần đăng nhập), mở trình duyệt tới `http://localhost:3000/api/venues/1`. Trong JSON hiện ra có `"parkingNote":"Gửi xe máy miễn phí, ô tô 10.000đ"`.

### Phần 3: giao diện hiện cột cho khách

**3.1. `js/venue.js`**, ngay sau dòng chứa chữ `Mở Google Maps` (dòng 94), thêm một dòng hiện ghi chú. Dòng này chỉ hiện khi sân có ghi chú.

Trước:
```
        <div class="addr"><span data-icon="pin">${esc(venue.address)}</span>
          ${secureMapsUrl(venue.mapsUrl) ? `<a href="${esc(secureMapsUrl(venue.mapsUrl))}" target="_blank" rel="noopener">Mở Google Maps</a>` : ''}</div>
        <p><span class="price">${money(venue.minPrice)}</span> ...
```
Sau:
```
        <div class="addr"><span data-icon="pin">${esc(venue.address)}</span>
          ${secureMapsUrl(venue.mapsUrl) ? `<a href="${esc(secureMapsUrl(venue.mapsUrl))}" target="_blank" rel="noopener">Mở Google Maps</a>` : ''}</div>
        ${venue.parkingNote ? `<p class="muted">Giữ xe: ${esc(venue.parkingNote)}</p>` : ''}
        <p><span class="price">${money(venue.minPrice)}</span> ...
```
(`esc(...)` là hàm làm sạch chữ để người dùng không chèn mã vào trang; luôn dùng nó khi in chữ do người dùng nhập.)

**Kiểm phần 3:** tải lại trang sân (địa chỉ http://localhost:3000/product-detail?id=1, bấm Ctrl+Shift+R). **Kết quả mong đợi:** dưới địa chỉ sân có dòng chữ xám **Giữ xe: Gửi xe máy miễn phí, ô tô 10.000đ**. Ảnh mẫu kết quả: `docs/anh-bai-tap/b-trang-san.jpg`.

### Phần 4: chủ sân nhập và sửa được

**4.1. `src/routes/owner-venues.js`**, trong `router.put('/venues/:id'`, danh sách `fields`, ngay sau dòng `mapsUrl` (dòng 137). Mỗi dòng nghĩa là: "tên trường giao diện gửi lên : [tên cột, giá trị]". Server cắt còn tối đa 200 ký tự để khớp cột.

Trước:
```
    mapsUrl: ['maps_url', p.mapsUrl === undefined ? undefined : mapsUrl(p.mapsUrl)],
    bankBin: ['bank_bin', p.bankBin],
```
Sau:
```
    mapsUrl: ['maps_url', p.mapsUrl === undefined ? undefined : mapsUrl(p.mapsUrl)],
    parkingNote: ['parking_note', p.parkingNote === undefined ? undefined : String(p.parkingNote).slice(0, 200)],
    bankBin: ['bank_bin', p.bankBin],
```

**4.2. `js/owner/settings.js`, ô nhập**: trong nhóm "Thông tin sân", ngay sau ô **Giới thiệu** (dòng 63), thêm một ô.

Trước:
```
        ${field('Giới thiệu', `<textarea class="textarea" id="description" name="description" rows="3">${esc(v.description || '')}</textarea>`, { id: 'description', full: true })}
      </div>`, { saveLabel: 'Lưu thông tin sân' })}
```
Sau:
```
        ${field('Giới thiệu', `<textarea class="textarea" id="description" name="description" rows="3">${esc(v.description || '')}</textarea>`, { id: 'description', full: true })}
        ${field('Ghi chú giữ xe', `<input class="input" id="parkingNote" name="parkingNote" maxlength="200" value="${esc(v.parkingNote || '')}">`, { id: 'parkingNote', full: true })}
      </div>`, { saveLabel: 'Lưu thông tin sân' })}
```

**4.3. `js/owner/settings.js`, gửi lên server**: dòng 184 (`info: () => Object.assign(body, {...`), thêm parkingNote vào cuối danh sách.

Trước (cuối dòng): `... filter(Boolean), description: val('description') }),`
Sau (cuối dòng): `... filter(Boolean), description: val('description'), parkingNote: val('parkingNote') }),`

**Kiểm phần 4:** tắt web, `npm start` lại (vì sửa `src/`). Đăng nhập chủ sân (`chusan1@datsan.local` / `Matkhau@123`) > **Cài đặt sân** > mở **Thông tin sân** > ô **Ghi chú giữ xe** đã có chữ từ phần 1 > đổi thành `Có chỗ gửi xe máy và ô tô` > **Lưu thông tin sân**. Trong Workbench chạy lại câu `SELECT id, name, parking_note FROM venues WHERE id = 1;`: chữ mới. Mở lại trang sân của khách: dòng **Giữ xe** hiện chữ mới. Xong, ba tầng đã nối với nhau.

### Hoàn tác bài (b)

Máy phải về trạng thái sạch để `git pull` và `npm run setup`/`check` về sau không vấp:

1. Tắt web (`Ctrl+C`).
2. `git restore .` (trả mọi file đã sửa). Rồi `git status`: nếu còn dòng `??` cho tệp migration mới thì `git clean -f db/migrations` (chỉ xóa tệp chưa theo dõi trong thư mục đó; kiểm trước bằng `git clean -n db/migrations`).
3. `npm run db:reset` (gõ `XOA`): dựng lại database từ schema.sql đã trả về nguyên bản, nên cột `parking_note` biến mất và bảng ghi nhận migration về đúng.
4. Kiểm: `git status` sạch, `npm run check` đạt hết.

Nếu bạn chỉ làm bước 2 (quên bước 3): `npm run check`/`setup` vẫn đạt (database của bạn vẫn được nhận vì có dấu do chính đường khởi tạo ghi lại, không so hình dạng bảng), nhưng cột còn nằm lại, nên vẫn nên chạy bước 3 cho sạch. `npm run db:reset` cũng chạy được, kể cả khi bạn thêm vài cột trong `db/schema.sql` rồi mới reset.

Câu hỏi thầy có thể hỏi và trả lời: *"Vì sao phải có tệp migration mà không chỉ sửa schema.sql?"* → Vì schema.sql chỉ chạy khi dựng database mới (nó xóa bảng cũ). Database đang có dữ liệu thật phải được nâng cấp bằng migration (chỉ thêm cột, không xóa dòng nào); web thật cũng nâng cấp theo cách này.

---

## Bài (c): thêm, sửa, xóa rồi xem dòng đổi trong MySQL Workbench

**Làm theo mục 3 và 4 của `docs/KICH-BAN-DEMO.md`** (chủ sân chặn giờ = thêm, sửa Giới thiệu = sửa, bỏ chặn = xóa; mỗi bước có câu `SELECT` xem dòng đổi). Không chép lại ở đây.

Bài tập thêm: **thấy "hủy" khác "xóa"** với đơn đặt sân.

1. Đăng nhập khách: `khach1@datsan.local` / `Matkhau@123`.
2. Mở `http://localhost:3000/product-detail?id=1`, bấm ngày **Mai**, bấm một ô **Trống**, bấm nút **Đặt sân** ở thanh dưới. Hộp **Xác nhận đặt sân** hiện ra, có mục **Cách trả tiền**: để nguyên **Chuyển khoản** (đã chọn sẵn), **đừng chọn Trả tại sân** (đơn trả tại sân chờ chủ sân đồng ý nên không ra `confirmed` như bước 3). Rồi bấm nút xác nhận trong hộp (nút ghi **Đặt sân**, kèm giá). Trang đơn hiện mã đơn dạng `SN` kèm số. Ghi lại mã này.
3. Trong Workbench:

   ```sql
   USE football_booking;
   SELECT id, code, status, cancelled_by, cancelled_at, cancel_reason FROM bookings ORDER BY id DESC LIMIT 1;
   ```
   Kết quả: `status` là `confirmed`.

   Trang đơn lúc này có thể hiện chữ **"Đang giữ sân · chuyển khoản trước …"** hoặc **"Chưa chuyển khoản"**: bạn không làm sai. Hệ thống lưu hai chuyện ở hai cột khác nhau: `status` là đơn đã có sân chưa (`confirmed` = sân đã giữ cho bạn), còn `payment_status` là tiền đã về chưa (`unpaid` = chưa chuyển khoản). Muốn thấy cả hai: `SELECT status, payment_status, pay_method FROM bookings ORDER BY id DESC LIMIT 1;` ra `confirmed`, `unpaid`, `transfer`. Không chuyển khoản trong hạn thì đơn mới hết hạn.
4. Trên trang đơn bấm **Hủy đặt sân**, gõ lý do `Bận việc`, bấm **Hủy đặt sân** trong hộp xác nhận.
5. Chạy lại câu SELECT ở bước 3. **Kết quả mong đợi:** **vẫn còn dòng đó**, nhưng `status` là `cancelled`, `cancelled_by` là `customer`, `cancel_reason` là `Bận việc`. Xem lịch sử và ô giờ:

   ```sql
   SELECT action, from_status, to_status, actor_role, note FROM booking_history WHERE booking_id = (SELECT MAX(id) FROM bookings) ORDER BY id;
   SELECT COUNT(*) FROM slot_claims WHERE booking_id = (SELECT MAX(id) FROM bookings);
   ```
   Kết quả: hai dòng lịch sử (`create`, rồi `cancel` kèm lý do) và `0` (ô giờ đã được nhả, người khác đặt lại được).

**So sánh với bỏ chặn giờ** (bài c ở KICH-BAN-DEMO): dòng `blocks` **biến mất hẳn** (xóa thật), còn đơn đặt sân thì **chỉ đổi trạng thái** và giữ lại. Lý do: đơn liên quan tiền (hoàn tiền, đối soát) nên phải truy vết được; khóa giờ không liên quan tiền nên xóa thật. Đây là câu trả lời cho "sao không có nút xóa đơn?".

**Hoàn tác:** `npm run db:reset` (gõ `XOA`). Kiểm: `npm run check` đạt hết. (Không có file nào bị sửa nên `git status` vốn đã sạch.)

---

## Bài (d): lần theo một nút bấm từ giao diện tới câu SQL

Nút chọn: **Bỏ chặn** ở trang **Lịch sân** của chủ sân (cũng là bước "xóa" trong kịch bản demo). Mỗi "trạm" là một file và dòng; mở từng file trong VS Code (`Ctrl+P`, gõ tên file, rồi `Ctrl+G` gõ số dòng).

| Trạm | File : dòng | Chuyện gì xảy ra |
|---|---|---|
| 1. Trang | `owner-schedule.html:31` | Trang nạp `js/owner/schedule.js` |
| 2. Nút | `js/owner/schedule.js:189` | Hộp thoại "Giờ đang bị chặn" có nút xác nhận mang chữ **Bỏ chặn** (hàm `openUnblock` bắt đầu ở dòng 183) |
| 3. Gọi server | `js/owner/schedule.js:195` | Khi bạn xác nhận, chạy `api.owner.unblock(id)` rồi tải lại lịch |
| 4. Cửa duy nhất | `js/api.js:287` | `unblock` = gửi `DELETE /api/owner/blocks/<id>` (mọi lời gọi từ giao diện đều qua file này; thao tác ghi kèm mã CSRF ở `js/api.js:62`) |
| 5. Ghép địa chỉ | `src/app.js:50` | Nhóm route `owner-blocks` được gắn dưới tiền tố `/owner` (trong `/api`) |
| 6. Kiểm quyền | `src/routes/owner-blocks.js:12` | Chỉ tài khoản vai trò chủ sân (`requireRole('owner')`) |
| 7. Route | `src/routes/owner-blocks.js:53` | `router.delete('/blocks/:id'`: tìm khóa giờ, kiểm đúng chủ sân, không cho xóa giờ giữ cho giải |
| 8. Câu SQL | `src/routes/owner-blocks.js:72` | `DELETE FROM blocks WHERE id = ?` |
| 9. Hệ quả | `db/schema.sql:249` | Ô giờ liên quan ở bảng `slot_claims` tự bị xóa theo (`ON DELETE CASCADE`); dòng 74 của route mời người đang chờ giờ đó |

**Tự kiểm:** làm bước "Bỏ chặn" trên giao diện (theo kịch bản demo), rồi trong Workbench `SELECT * FROM blocks ORDER BY id DESC LIMIT 3;`: dòng khóa giờ đã mất.

**Trả lời thầy "luồng FE → BE → DB" bằng một câu:** "Nút bấm trong `js/owner/schedule.js` gọi `api.owner.unblock`; `js/api.js` gửi `DELETE /api/owner/blocks/<id>`; route trong `src/routes/owner-blocks.js` kiểm quyền rồi chạy `DELETE FROM blocks`; MySQL xóa dòng đó và các ô giờ liên quan."

Tự tìm thêm (cùng cách): nút **Đặt sân** của khách → `js/venue.js` hàm `submitBooking` → `POST /api/bookings` → `src/routes/bookings.js` → `src/services/bookingCore.js` (xem `docs/BAN-DO-CODE.md` mục 3).

**Hoàn tác:** không sửa gì nên không cần.

---

## Bài (e): Git: nhánh, commit, push, pull, xung đột

Bài này tập đúng việc thầy có thể bảo: "push lên GitHub, pull về, xử lý xung đột". Cách của nhóm:

- **Đường chính:** mỗi bạn push **một nhánh tập riêng** tap-<tên> lên repo GitHub thật của nhóm (remote tên `origin`, có sẵn khi bạn clone theo hướng dẫn chạy local). **Khi tập và theo mặc định không ai push `main`.** Ngoại lệ duy nhất: thầy trực tiếp yêu cầu trong buổi thi; khi đó làm theo cách nhỏ và hoàn tác được ở bước 6 của `docs/KICH-BAN-DEMO.md`.
- **Đường dự phòng:** một kho trần nằm cạnh dự án (thư mục ggo-push-thu.git, remote tên `thu`), dùng khi mất mạng hoặc máy chưa được cấp quyền. Mọi lệnh bên dưới giống hệt, chỉ đổi chữ `origin` thành `thu` (cách dựng ở mục "Đường dự phòng" cuối bài).

Quy ước tên: thay `an` trong `tap-an` bằng tên của bạn, viết thường, không dấu, không khoảng trắng (ví dụ `tap-binh`). Nhánh thứ hai dùng ở e4 và e5 là `tap-an-b`. Hai bạn cùng tên thì bạn đến sau thêm chữ cái đầu của họ (`tap-an-n`). Trước khi push, xem ai đã dùng tên chưa:

```
git ls-remote --heads origin "tap-*"
```
Mỗi dòng in ra là một nhánh tập đang có trên GitHub. Không thấy tên của bạn là dùng được.

### Trước hôm thi: để chắc chắn push được (mỗi bạn tự đánh dấu)

Push lên GitHub chỉ chạy khi bạn **được mời làm cộng tác viên**, đã nhận lời mời và máy bạn đã đăng nhập GitHub. Không có đủ ba thứ này, lúc thầy gọi sẽ báo lỗi quyền (xem "Đường dự phòng"). Hiện repo mới có ba người được mời (thanhdat09cpr, danhbui31241021966-UEH, thanhphong-36), nên **các bạn còn lại phải được mời trước**. Làm theo thứ tự:

- [ ] 1. Gửi tên tài khoản GitHub của bạn cho Danh (danhbui31241021966-UEH, chủ repo) và nhờ Danh mời làm cộng tác viên (trên trang repo của GitHub, mục Settings, phần Collaborators; giao diện có thể đổi chữ chút ít).
- [ ] 2. Nhận lời mời: GitHub gửi email và hiện thông báo trên trang github.com; mở lời mời và bấm chấp nhận. Chưa chấp nhận thì push vẫn bị từ chối.
- [ ] 3. Máy bạn đã clone repo theo `docs/CHAY-LOCAL.md` (địa chỉ ở đó). Nếu clone lúc chưa có quyền, vẫn dùng được: origin đã đúng.
- [ ] 4. Push thử một nhánh tập (e1 đến e3 bên dưới). Lần push đầu máy hỏi đăng nhập GitHub:
  - Máy cài Git thường thấy hiện **cửa sổ trình duyệt** hoặc cửa sổ nhỏ đề nghị đăng nhập GitHub (Windows thường như vậy). Đăng nhập bằng tài khoản đã được mời, cho phép.
  - Nếu terminal hỏi tên đăng nhập và mật khẩu: GitHub **không nhận mật khẩu tài khoản** ở đây, nhập sẽ báo sai. Dừng lại, đi tiếp bằng đường dự phòng và báo người phụ trách; đừng thử mãi.
  - Người viết chưa kiểm được các cửa sổ này (không có tài khoản để thử), nên hình dạng thật có thể khác một chút.
- [ ] 5. Thấy dòng nhánh của bạn khi gõ `git ls-remote --heads origin "tap-*"`: đã push được.
- [ ] 6. Mở thử một Pull Request tập (mục "Pull Request tập" bên dưới), không gộp, rồi đóng.
- [ ] 7. Dọn nhánh tập (mục "Hoàn tác bài (e)").

Chưa tick được ô 2 hoặc 4 trước hôm thi: báo người phụ trách, và chuẩn bị đường dự phòng (đã đủ để cho thầy xem Git chạy).

Một lần, để `git pull` chạy đúng cách trong bài này (cài đặt này vô hại, để lại cũng được; muốn trả lại thì xem "Hoàn tác bài (e)"):

```
git config pull.rebase false
```

### Bắt đầu sạch: kiểm trước khi tập (làm cả lần đầu)

Tập lần hai (hoặc tập bài này sau khi đã làm bước 6 của `docs/KICH-BAN-DEMO.md`) mà chưa dọn lần trước thì sẽ vấp, vì cả hai dùng chung tên nhánh `tap-an` và kho dự phòng. Chạy ba lệnh xem còn sót gì:

```
git branch --list "tap-*"
git ls-remote --heads origin "tap-*"
git remote
```
- Không thấy nhánh `tap-...` của bạn trong hai lệnh đầu, và `git remote` chỉ có `origin`: máy sạch, qua e1.
- Còn sót: làm các bước 2, 3, 4 của mục "Hoàn tác bài (e)" ở cuối bài rồi chạy lại ba lệnh. Báo lỗi kiểu "not found" hay "No such remote" khi xóa thứ vốn không có là bình thường.
- Nhánh `tap-...` trên GitHub **không phải của bạn** (tên giống nhưng người khác tạo): đừng xóa, đổi tên của bạn (xem quy ước tên ở đầu bài).
- Có thư mục ggo-push-thu.git cạnh dự án từ lần trước: xóa nó (bước 4 ở Hoàn tác) trước khi dựng lại.

Nếu bỏ qua bước này, các lỗi sẽ gặp: `fatal: a branch named 'tap-an' already exists` (nhánh cũ còn trên máy), `error: remote thu already exists` (remote cũ), và `rejected ... tip of your current branch is behind` khi push (nhánh cùng tên trên GitHub hoặc kho dự phòng đã có commit cũ). Cả ba đều giải bằng cách dọn như trên rồi làm lại.

### e1. Nhánh

```
git branch --show-current
git switch -c tap-an
git branch
```
Dòng đầu cho biết bạn đang ở nhánh nào (nhớ tên). Nhánh mới `tap-an` hiện với dấu `*`.

### e2. Sửa, xem, commit

Mở `css/app.css`, dòng 14, đổi `--lime-400: #d9f23d;` thành `--lime-400: #ff7a1a;`, lưu. Rồi:

```
git status --short
git diff
git add css/app.css
git commit -m "Doi mau nhan thanh cam"
git log --oneline -3
```
`git status --short` chỉ hiện một dòng ` M css/app.css`. `git diff` hiện dòng cũ (bắt đầu bằng `-`) và dòng mới (`+`). `git log` hiện commit mới trên cùng.

### e3. Push lên GitHub

```
git push -u origin tap-an
git ls-remote --heads origin "tap-*"
```
Lần đầu có thể hiện cửa sổ đăng nhập (xem ô 4 ở danh sách trên). **Kết quả mong đợi:** Git in `* [new branch]      tap-an -> tap-an` và dòng `branch 'tap-an' set up to track 'origin/tap-an'`; lệnh thứ hai in một dòng có chữ refs/heads/tap-an.

Khi tập, sau chữ `origin` luôn là một tên nhánh `tap-...`, không phải `main`. Gõ nhầm `git push origin main` lúc tập là lỗi (nó đưa thay đổi lên nhánh chung); push `main` chỉ có một trường hợp được phép, nêu ở đầu bài này.

### e4. Pull: bạn cùng nhóm đẩy thêm, bạn kéo về

Ở nhà không có bạn thứ hai, nên bạn tự đóng vai "bạn B" bằng một nhánh thứ hai. Đang ở nhánh `tap-an`:

```
git switch -c tap-an-b
```
Mở `css/app.css`, dòng 15 (`--lime-300: #e6f77a;`), đổi mã màu thành #ffd199, lưu, rồi:

```
git commit -am "Ban B doi mau nhat"
git push -u origin tap-an-b
git switch tap-an
git pull origin tap-an-b
git log --oneline -3
```
**Kết quả mong đợi:** chữ Fast-forward, tệp css/app.css đổi 1 dòng; `git log` có commit "Ban B doi mau nhat" ở trên cùng. Mở `css/app.css` thấy dòng 15 đã đổi. (Lệnh `git commit -am` gộp `add` và `commit` cho các tệp đã có sẵn trong Git; ở bài này chỉ có đúng một tệp bị sửa.)

### e5. Xung đột (hai người sửa cùng một dòng)

Đang ở nhánh `tap-an` (vai bạn A): đổi dòng 14 thành `--lime-400: #ff4d4d;`, lưu, rồi:

```
git commit -am "A doi mau do"
git switch tap-an-b
```
Ở nhánh `tap-an-b` (vai bạn B): đổi **cũng dòng 14**, nhưng thành `--lime-400: #2f80ed;`, lưu, rồi:

```
git commit -am "B doi mau xanh"
git push origin tap-an-b
git switch tap-an
git pull origin tap-an-b
```
**Kết quả mong đợi:** `CONFLICT (content): Merge conflict in css/app.css` và `Automatic merge failed; fix conflicts and then commit the result.` Không phải hỏng: Git không biết giữ màu nào nên hỏi bạn.

Giải quyết:

1. Mở `css/app.css`. Quanh dòng 14 thấy:
   ```
   <<<<<<< HEAD
     --lime-400: #ff4d4d;
   =======
     --lime-400: #2f80ed;
   >>>>>>> <mã commit>
   ```
   Phần giữa `<<<<<<< HEAD` và `=======` là **của bạn** (Current), phần dưới là **từ nhánh kéo về** (Incoming, của bạn B). Trong VS Code có nút nhỏ phía trên: **Accept Current Change** (giữ của bạn), **Accept Incoming Change** (giữ của B), **Accept Both Changes**. Bấm **Accept Incoming Change** (hoặc tự xóa các dòng `<<<<<<<`, `=======`, `>>>>>>>` và giữ đúng một dòng màu).
2. Lưu tệp. Kiểm tra không còn dấu `<<<<<<<` nào trong tệp.
3. ```
   git add css/app.css
   git commit -m "Gop mau: giu mau cua B"
   git push origin tap-an
   ```
**Kết quả mong đợi:** `git status` sạch; `git log --oneline -5` có commit gộp. Muốn hủy giữa chừng, trước khi commit: `git merge --abort` (về trạng thái trước lúc pull).

Khi nhóm có hai người thật, cách làm y hệt, chỉ khác: mỗi người ở máy mình, cùng một nhánh `tap-...` (hoặc người này kéo nhánh của người kia). Xung đột xảy ra đúng như trên.

### Pull Request tập (không gộp)

Pull Request (PR) là yêu cầu "xin gộp nhánh này vào nhánh kia" để người khác xem trước. Tập một PR thật từ `tap-an` vào `main`, **chỉ để xem và đóng, tuyệt đối không bấm gộp**. Các bước dưới đây người viết chưa kiểm được trên GitHub thật; chữ trên nút có thể khác một chút, hãy tìm nút có nghĩa tương đương:

1. Mở trang repo trên github.com (địa chỉ ở `docs/CHAY-LOCAL.md`). Sau khi vừa push, GitHub thường hiện dải vàng gợi ý mở PR cho nhánh vừa push (có nút kiểu "Compare & pull request"); bấm vào đó. Không thấy thì vào thẻ **Pull requests** rồi bấm nút tạo mới (kiểu "New pull request").
2. Chọn đúng hai đầu: nhánh nhận (base) là `main`, nhánh của bạn (compare) là `tap-an`. Nếu hai đầu đang ngược hoặc sai tên nhánh thì sửa lại trước khi tạo.
3. Đặt tiêu đề, ví dụ `Tap: doi mau nhan`, rồi bấm nút tạo (kiểu "Create pull request"). Trang PR hiện danh sách commit và phần thay đổi `css/app.css`.
4. **Không bấm nút gộp** (kiểu "Merge pull request"), kể cả khi nó sáng và có vẻ bình thường. PR gộp vào `main` là sửa nhánh chung của cả nhóm, bài tập không cần việc đó.
5. Xem xong, kéo xuống cuối trang PR và bấm nút đóng (kiểu "Close pull request"). PR đã đóng vẫn còn trong danh sách để thầy xem nếu hỏi.

Thấy chữ kiểu "This branch has conflicts that must be resolved" trên PR: đó là PR của bạn xung đột với `main` (không phải lỗi máy bạn). Với PR tập, cứ đóng.

Muốn thấy xung đột **ngay trên PR** mà vẫn không đụng `main`: làm e5 đến hết lệnh `git push origin tap-an-b`, nhưng **trước lệnh `git pull origin tap-an-b`** hãy chạy thêm `git push origin tap-an` (để GitHub có cả màu đỏ của A lẫn màu xanh của B). Rồi mở PR mới: nhánh nhận là `tap-an`, nhánh so là `tap-an-b`. Trang PR nên báo hai nhánh xung đột. Đóng PR đó (không gộp), rồi làm tiếp e5 từ lệnh pull. Phần này chưa kiểm được trên GitHub thật, chỉ là gợi ý thêm, không bắt buộc: bài e5 ở trên đã đủ cho phần xung đột.

### Đường dự phòng: mất mạng, hoặc chưa có quyền

Lỗi hay gặp khi thiếu quyền: `Permission denied`, `403`, hoặc `Repository not found` lúc push. Mất mạng: `Could not resolve host`. Cả hai cách đều chuyển sang kho trần cạnh dự án:

```
git init --bare ../ggo-push-thu.git
git remote add thu ../ggo-push-thu.git
git push -u thu tap-an
git ls-remote thu
```
`git ls-remote thu` hiện dòng có chữ refs/heads/tap-an. Từ đó làm e4 và e5 y hệt, thay `origin` bằng `thu` trong mọi lệnh (ví dụ `git pull thu tap-an-b`). Với thầy, nói thật: "máy em chưa được cấp quyền (hoặc đang mất mạng), em demo trên kho thử có cùng lệnh". Kho trần không có trang PR, nên phần Pull Request bỏ qua.

### Hoàn tác bài (e)

1. **Đóng PR tập** (nếu đã mở) trên GitHub, như bước 5 ở trên.
2. **Xóa nhánh trên GitHub:** xóa **từng nhánh một** (xóa hai nhánh trong một lệnh thì nhánh nào không có sẽ làm hỏng cả lệnh):
   ```
   git push origin --delete tap-an
   git push origin --delete tap-an-b
   git ls-remote --heads origin "tap-*"
   ```
   Lệnh cuối không còn dòng nào của bạn là xong. Chưa push `tap-an-b` thì lệnh xóa nó báo `remote ref does not exist`: bỏ qua. (Sau khi đóng PR, trang PR cũng có thể hiện nút xóa nhánh; dùng được thay cho lệnh này.)
3. **Xóa nhánh trên máy.** Trước hết xem có sửa dở chưa commit không, vì sửa dở sẽ chặn việc đổi nhánh (Git báo `Aborting`):
   ```
   git status --short
   ```
   Nếu hiện ` M css/app.css`: `git checkout -- css/app.css` (bỏ sửa dở). Rồi quay về nhánh đang đứng trước bài này và xóa nhánh tập; nhánh tập có commit nên Git chỉ xóa được khi bạn ép bằng `-D`:
   ```
   git switch main
   git branch -D tap-an tap-an-b
   ```
   (Nếu trước bài bạn không đứng ở `main`, thay `main` bằng nhánh đó; `git branch --show-current` ở e1 đã cho biết.) Nhánh nào không có thì Git báo `not found` và vẫn xóa nhánh còn lại.
4. **Nếu đã dùng đường dự phòng:**
   ```
   git remote remove thu
   ```
   rồi xóa thư mục ggo-push-thu.git cạnh dự án (Explorer/Finder; Mac: `rm -rf ../ggo-push-thu.git`; Windows PowerShell: `Remove-Item -Recurse -Force ..\ggo-push-thu.git`).
5. **Trả lại cài đặt pull (tùy chọn):** `git config --unset pull.rebase`. Để lại cũng không sao: nó chỉ làm `git pull` gộp như bài đã tả.

Kiểm: `git status` sạch, `git branch` không còn nhánh tap-..., tệp css/app.css dòng 14 lại là `#d9f23d` và dòng 15 là `#e6f77a`.

---

## Làm xong cả năm bài

- `git status` sạch.
- `npm run check` ra 6 dòng `[OK]`.
- Nếu cần dữ liệu về như ban đầu: `npm run db:reset`.
