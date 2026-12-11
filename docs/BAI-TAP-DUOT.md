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
4. **Không bài nào yêu cầu push vào nhánh chính (`main`)**. Mọi bài tập ở trên một nhánh riêng và/hoặc kho thử cục bộ. Làm xong thì hoàn tác.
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
2. Mở `http://localhost:3000/product-detail?id=1`, bấm ngày **Mai**, bấm một ô **Trống**, bấm nút **Đặt sân** ở thanh dưới, rồi bấm nút xác nhận đặt trong hộp hiện ra. Trang đơn hiện mã đơn dạng `SN` kèm số. Ghi lại mã này.
3. Trong Workbench:

   ```sql
   USE football_booking;
   SELECT id, code, status, cancelled_by, cancelled_at, cancel_reason FROM bookings ORDER BY id DESC LIMIT 1;
   ```
   Kết quả: `status` là `confirmed`.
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

Dùng **kho thử cục bộ** (một thư mục Git trống nằm cạnh dự án), không cần quyền gì, không đụng nhánh chính hay repo chung. Phần đẩy lên GitHub thật và PR ở mục cuối.

Một lần, để `git pull` chạy đúng cách trong bài này:

```
git config pull.rebase false
```

### e1. Nhánh

```
git branch --show-current
git switch -c tap-ban-a
git branch
```
Dòng đầu cho biết bạn đang ở nhánh nào (nhớ tên). Nhánh mới `tap-ban-a` hiện với dấu `*`.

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

### e3. Push lên kho thử

```
git init --bare ../ggo-push-thu.git
git remote add thu ../ggo-push-thu.git
git push -u thu tap-ban-a
git ls-remote thu
```
`git ls-remote thu` hiện một dòng có chữ refs/heads/tap-ban-a: nhánh đã lên kho thử.

### e4. Pull: bạn cùng nhóm đẩy thêm, bạn kéo về

Giả lập "bạn B" bằng một thư mục thứ hai (lệnh `git clone` có thể in cảnh báo `remote HEAD refers to nonexistent ref`: bình thường, vì kho thử mới chỉ có nhánh `tap-ban-a`):

```
git clone ../ggo-push-thu.git ../ggo-ban-b
cd ../ggo-ban-b
git switch tap-ban-a
```
Trong thư mục ggo-ban-b, mở `css/app.css`, dòng 15 (`--lime-300: #e6f77a;`), đổi mã màu thành #ffd199, lưu, rồi:

```
git add css/app.css
git commit -m "Ban B doi mau nhat"
git push origin tap-ban-a
cd ../ggo
```
(Dòng cuối: quay về thư mục dự án của bạn; thay `ggo` bằng tên thư mục thật của dự án.) Giờ ở thư mục dự án:

```
git pull thu tap-ban-a
git log --oneline -3
```
**Kết quả mong đợi:** chữ Fast-forward (hoặc Updating ...), `css/app.css` đổi 1 dòng; `git log` có commit "Ban B doi mau nhat" ở trên cùng. Mở `css/app.css` thấy dòng 15 đã đổi.

### e5. Xung đột (hai người sửa cùng một dòng)

Ở thư mục dự án (bạn A), đổi dòng 14 thành `--lime-400: #ff4d4d;`, rồi `git add css/app.css` và `git commit -m "A doi mau do"` (chưa push).

Sang thư mục bạn B: `cd ../ggo-ban-b`, `git pull origin tap-ban-a`, rồi đổi **cũng dòng 14** thành `--lime-400: #2f80ed;`, `git add css/app.css`, `git commit -m "B doi mau xanh"`, `git push origin tap-ban-a`, rồi `cd ../ggo`.

Bạn A kéo về:

```
git pull thu tap-ban-a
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
   Phần giữa `<<<<<<< HEAD` và `=======` là **của bạn** (Current), phần dưới là **từ kho** (Incoming, của bạn B). Trong VS Code có nút nhỏ phía trên: **Accept Current Change** (giữ của bạn), **Accept Incoming Change** (giữ của B), **Accept Both Changes**. Bấm **Accept Incoming Change** (hoặc tự xóa các dòng `<<<<<<<`, `=======`, `>>>>>>>` và giữ đúng một dòng màu).
2. Lưu tệp. Kiểm tra không còn dấu `<<<<<<<` nào trong tệp.
3. ```
   git add css/app.css
   git commit -m "Gop mau: giu mau cua B"
   git push thu tap-ban-a
   ```
**Kết quả mong đợi:** `git status` sạch; `git log --oneline -5` có commit gộp. Muốn hủy giữa chừng, trước khi commit: `git merge --abort` (về trạng thái trước lúc pull).

### Hoàn tác bài (e)

Ở thư mục dự án:

```
git switch -
git branch -D tap-ban-a
git remote remove thu
```
Rồi xóa hai thư mục bên cạnh dự án: ggo-ban-b và ggo-push-thu.git (Explorer/Finder; hoặc Mac: `rm -rf ../ggo-ban-b ../ggo-push-thu.git`; Windows PowerShell: `Remove-Item -Recurse -Force ..\ggo-ban-b, ..\ggo-push-thu.git`). `git switch -` đưa bạn về nhánh đang đứng trước bài này. Kiểm: `git status` sạch, `git branch` không còn nhánh tap-ban-a, `css/app.css` dòng 14 lại là `#d9f23d`.

### Phần chờ chốt: đẩy lên GitHub thật và Pull Request

Mục này **chưa viết**: cần quyết định của người phụ trách về việc nhóm có tập push một nhánh tập lên repo GitHub chung hay không (và tên nhánh). Quy tắc chắc chắn từ giờ: **không ai push thẳng vào `main`**; mọi thay đổi lên repo chung đi qua nhánh riêng và Pull Request.

---

## Làm xong cả năm bài

- `git status` sạch.
- `npm run check` ra 6 dòng `[OK]`.
- Nếu cần dữ liệu về như ban đầu: `npm run db:reset`.
