# Báo cáo QA – GGO, bản backend thật (Express + MySQL)

Ngày kiểm: 09/12/2026, 08:25 đến 10:30 và 12:52 đến 13:40 giờ VN. Người kiểm: lane QA (một lead, hai người kiểm).

Đây là báo cáo chính thức, cùng khung với `docs/QA-REPORT.md` (phụ lục cho bản dữ liệu mẫu). Mã lỗi ở đây bắt đầu bằng **B**; mã **G** là lỗi của bản dữ liệu mẫu được kiểm lại ở mục 5.

## 1. Trả lời ngắn

- **Server chặn đúng người.** Bảng phân quyền ở tầng HTTP chạy bốn lần trên bốn image (`afd75ff` 468 lệnh, `c964e9c` 491, `18453c4` 472, `0da55a3` 482): không lệnh nào đọc hay ghi được dữ liệu của người khác (mục 6, mục 13).
- **Một lỗi mức Chặn đã được sửa trong buổi kiểm**: tài khoản chủ sân demo (mật khẩu công khai) đổi được tài khoản nhận tiền của sân (B01). Tìm thấy trên image `afd75ff`, kiểm lại trên `c964e9c`: bị khóa ở cả giao diện và server.
- **Tranh giờ không đặt trùng.** Hai khách ở hai phiên bắn lệnh cùng lúc: 6 vòng, vòng nào cũng đúng một đơn thành công (mục 7).
- Buổi sáng tìm ra **8 lỗi Vừa** và **13 mục Nhẹ hoặc do cấu hình** (mục 4). Sau khi DB được khởi tạo lại lúc 12:50 và image được nâng ba lần, kiểm lại trên bản cuối `0da55a3`: cả 8 lỗi Vừa đã hết (B20 được đổi tên tab và chấp nhận ở dạng hiện tại), kể cả hai mục ưu tiên về dữ liệu mẫu (B10, B11); còn lại là mục đã có quyết định giữ (B03, B04), mục đã giảm nhẹ và được chấp nhận (B12, B20, G17, G20 ở 1440), một mục không kiểm được trọn luồng (B22, chỉ có bằng chứng gián tiếp), và ba mục Nhẹ mới B23–B25 (B23 đã hết; B24 chuyển đợt sau; B25 sửa trong dữ liệu mẫu cuối). Bảng trạng thái từng lỗi ở mục 13.
- **20 lỗi của bản dữ liệu mẫu**: buổi sáng 14 hết, 3 đổi dạng nhẹ hơn (G05, G06, G17), 2 còn (G16, G20), 1 chưa kiểm được vì cần giờ khuya (G02). Trên bản cuối G16 hết, G20 hết ở 390 và đã giảm nhẹ ở 1440. Mục 5 và mục 13.
- **Tài khoản demo**: khối demo chỉ có Khách hàng và Chủ sân; không đổi được email, không có chỗ đổi mật khẩu, không đổi được nơi nhận tiền (từ `c964e9c`); tài khoản admin mẫu không vào được bằng mật khẩu mẫu (mục 8).
- **Thư thật**: 5 thư cả ngày (sáng: xác nhận email, giữ chỗ, hủy; sau khởi tạo lại: xác nhận email, giữ chỗ), đều tới trong dưới 20 giây và đúng nội dung (mục 9, mục 13).
- **Hết phiên, mất mạng, 429**: đều có câu báo hiểu được và không tạo đơn trùng (mục 7).
- e2e `f-live-smoke` xanh ở 390 và 1280 trên `afd75ff`, `18453c4` và `0da55a3` (mục 12, mục 13). Các trang chính không tràn ngang ở 390 / 1440 / 1920 (mục 11).
- **Còn phải kiểm sau lần khởi tạo DB cuối trước giờ mở web**: hai thông báo mẫu sai (B25), và dữ liệu mẫu "đang sống" tự cạn dần theo thời gian sau khởi tạo (ghi chú cuối mục 13).
- Phần chưa kiểm nằm ở mục 14; đáng kể nhất là luồng tiền sau khi chủ sân bấm "Đã nhận tiền" (trả lại tiền theo ba mốc) và điện thoại thật.

## 2. Đã kiểm cái gì, ở đâu

| Hạng mục | Chi tiết |
|---|---|
| Bản được kiểm | Bản chạy thử trên VPS (nhánh `dot8-ban-that`), MySQL 8.0. Image `ggo-api:afd75ff` từ 08:25 đến khoảng 09:12; image `ggo-api:c964e9c` từ 09:13. Đọc tên image bằng `bash scripts/vps.sh status` (08:30, 09:08, 09:13). DB được khởi tạo lại lúc 12:50; sau đó image `2eca75c` (tới 12:56), `18453c4` (12:56–13:31), `0da55a3` (từ 13:31, bản cuối của đợt). Trừ khi ghi khác, kết quả ở mục 3–12 là trên `afd75ff` với dữ liệu mẫu buổi sáng; kết quả trên dữ liệu mới và các image sau nằm ở mục 13. |
| Đường vào | Tunnel SSH tới VPS rồi `scripts/trial-proxy.mjs` ở `http://127.0.0.1:3041` (cookie phiên có cờ Secure nên phải qua proxy này). Mọi người kiểm đi chung một IP. |
| Đặc tả | `docs/PRD.md` (luật R1–R18, danh sách màn, luồng chính). |
| Giao diện | CLI `agent-browser` (Chrome for Testing 152), một phiên cho cả lane, khổ 390 là chính, xem lại ở 1440 và 1920. Đăng nhập bằng form. |
| Tầng HTTP | Script Node dùng `fetch` (không mở trình duyệt) trong `qa/be/api/`: đăng nhập bằng `POST /api/auth/login` như form, lấy token CSRF như trình duyệt. Không dùng `api.proto`. |
| Bộ e2e | `e2e/f-live-smoke.mjs` (flow duy nhất viết cho bản thật), Chromium không đầu đi kèm Playwright (headless shell bản 1255), chạy tuần tự ở 390 rồi 1280 (mục 12). |
| Mail thật | 5 thư cả ngày, tới một hộp thư dùng một lần do QA kiểm soát: 3 thư buổi sáng (mục 9), 2 thư sau khi khởi tạo lại DB (mục 13, được duyệt thêm). |
| Tài khoản | Tài khoản mẫu `khach1`, `khach2`, `khach3`, `chusan1`, `chusan2`; một tài khoản QA tự đăng ký tên "QA test GGO"; phiên admin (mật khẩu không ghi ở đâu trong báo cáo, script hay ảnh). |
| Không làm | Không sửa mã, không đụng MySQL, không thử trần 300 lượt đăng nhập theo IP, không dùng Chrome của người dùng. |

Mức độ: **Chặn** (luồng chính không đi được, sai tiền, lộ dữ liệu người khác), **Nặng** (sai luật PRD hoặc làm người dùng hiểu sai trạng thái hay tiền), **Vừa** (gây vướng, có đường vòng), **Nhẹ** (trình bày, chữ, tiện dụng).

## 3. Bảng luồng

Chỉ ghi những gì đã làm trên bản thật. Luồng nào bản dữ liệu mẫu đã kiểm mà lượt này không đi lại thì nằm ở mục 14.

| Luồng | Kết quả | Đã làm gì để kết luận | Lỗi liên quan |
|---|---|---|---|
| Đăng ký, xác nhận email | Đạt, có ghi chú | Đăng ký tài khoản mới bằng email thật, nhận thư, mở link, bấm "Xác nhận email", tải lại trang, mở lại link lần hai và lần ba. | B03, G05 |
| Đăng nhập, sai mật khẩu | Đạt | Sai mật khẩu và email không có: cùng câu "Số điện thoại/email hoặc mật khẩu không đúng". Tài khoản admin mẫu với mật khẩu mẫu: 401. | |
| Đặt sân, trang đơn, mã QR | Đạt | Đặt qua giao diện 6 lần (4 lần tay, 2 lần e2e), qua API 14 lần; giá, hạn chuyển khoản 15 phút, trạng thái đúng. "Số tiền" trên QR đã có dấu chấm và "đ". | |
| Hết hạn giữ chỗ (R5) | Đạt | Đơn SN01131 hạn 08:45:07: đúng giờ server chuyển sang hết hạn, ô giờ trở lại trống. | G01 |
| Hủy đơn chưa trả tiền | Đạt | Hủy 15 đơn thử, đều về "đã hủy", ô trở lại trống; hủy trước hơn 12 giờ không tính hủy sát giờ. | |
| Hai khách tranh một giờ (R4) | Đạt | Mục 7. | |
| Khách đặt, chủ sân thấy ngay | Đạt, có lỗi | Mục 7. | B02, B18 |
| Hết phiên giữa lúc đặt | Đạt, có ghi chú | Mục 7. | B06 |
| Mất mạng lúc đặt | Đạt | Mục 7. | |
| Sai mật khẩu nhiều lần (429) | Đạt | Mục 7. | |
| Tài khoản demo | Lỗi | Mục 8. | **B01**, B05 |
| Thư thông báo đặt sân | Đạt, có ghi chú | Mục 9. | B03, B04 |
| Tìm sân gõ không dấu | Đạt | "ty do" ra Tý Đô, " thanh phat " ra Thành Phát, "xyzxyz" ra 0 sân. | |
| Thông báo | Đạt phần chính | Bấm một dòng mở đúng đơn và số chưa đọc giảm 41 → 40. | G06, B07 |
| Chủ sân: Lịch sân, danh sách, Hôm nay | Đạt, có lỗi | Xem lưới và danh sách ở 390 / 1440 / 1920; thấy đơn khách vừa đặt kèm nút "Đã nhận tiền", "Hủy". | B02, B17, G20 |
| Chủ sân: Khách nhờ báo giá | Lỗi | Mở màn, đối chiếu đồng hồ với trang của khách. | B16 |
| Chủ sân: Cài đặt sân | Lỗi | Đổi tài khoản nhận tiền bằng tài khoản demo. | **B01** |
| Admin | Đạt phần đã xem, có lỗi | Chỉ xem, không bấm thao tác ghi: Tài khoản, Lịch đặt, Nhật ký ở 390 và 1440. Khóa và mở khóa một tài khoản thử qua API. | B12, B19 |
| Phân quyền | Đạt | Mục 6. | B09 |
| Khổ 390 / 1440 / 1920 | Đạt, có ghi chú | Mục 11. | G20, B17 |

## 4. Danh sách lỗi

Mỗi lỗi ghi image đã kiểm. Cột "Quyết định" là của người điều phối trong lúc kiểm.

### B01 – Tài khoản demo của chủ sân đổi được tài khoản nhận tiền của sân · **Chặn nếu mở công khai**

- Tìm thấy trên image `afd75ff`. **Đã hết trên image `c964e9c`** (kiểm lại 09:14–09:18, mục 13).
- Vì sao nặng: mật khẩu tài khoản demo là công khai. Ai cũng vào được `chusan2`, đổi số tài khoản nhận tiền thành của mình, và khách thật quét QR sẽ chuyển tiền cho người đó.
- Các bước (giao diện, 08:29:20): đăng nhập `chusan2` → Cài đặt sân (sân Hoàng Gia) → sửa "Tài khoản nhận tiền" → Lưu.
- Mong đợi: bị từ chối như khi đổi email ("Đây là tài khoản demo dùng chung…").
- Thực tế: "Đã lưu: tài khoản nhận tiền (mã qr)". Đã khôi phục giá trị cũ lúc 08:29:28 và kiểm lại.
- Tầng HTTP (08:37): `PUT /api/owner/venues/2` kèm `bankBin`, `bankAccount`, `bankAccountName` → 200 (gửi đúng giá trị đang có nên nội dung không đổi). Vì vậy khóa phải nằm ở server; ẩn ô nhập ở giao diện là chưa đủ.
- Ảnh: `docs/qa/be/doi-tk-nhan-tien.png`. Phụ: câu báo viết thường "mã qr".
- Quyết định: sửa, khóa ở server.

### B02 – Chủ sân nhiều sân mở link đơn của sân khác thì "Không tìm thấy" · Vừa

- Các bước: `chusan2` đang chọn sân Hoàng Gia, mở `/owner-bookings?id=1131` (đơn của sân Thủ Đức Riverside, cũng của `chusan2`). Lặp lại chiều ngược với `?id=1130`. Tái hiện 2/2. Link trong thông báo cũng đi đường này.
- Mong đợi: tự chuyển sang sân của đơn rồi hiện đơn.
- Thực tế: "Không tìm thấy lịch đặt này trong sân bạn đang xem." kèm nút "Xem tất cả lịch đặt".
- Ảnh: `docs/qa/be/chusan-tb-link-khac-san.png`.
- Quyết định: sửa.

### B10 – Gần nửa số đơn mẫu đã thành "hết hạn giữ chỗ" · Vừa (ưu tiên)

- Số đo (08:40–08:45, qua phiên admin, đếm đủ theo từng sân): 549 trên 1146 đơn ở trạng thái hết hạn. 541 đơn trong đó được tạo lúc 03:xx–04:xx sáng 09/12, đều chưa trả tiền, 547 đơn hết hạn đúng 15 phút sau giờ tạo. Tức là dữ liệu khởi tạo sinh ra các đơn giữ chỗ chưa trả tiền rồi hệ thống cho hết hạn hàng loạt, không phải khách bỏ giữ chỗ.
- Người dùng thấy gì: danh sách lịch đặt của chủ sân mở ra toàn nhãn "Quá hạn" (`docs/qa/be/g20-chip-390.png`); chủ sân mẫu có 301 thông báo chưa đọc, phần lớn từ 04:16 (đây là gốc của B07); các ô giờ đó trở lại trống nên lịch thưa hơn ý định.
- Phụ: đơn id 16 của `khach2` (20:00 ngày 08/12, đã qua) vẫn "đã có sân", chưa trả tiền, không có hạn, không có kết quả.
- Quyết định: sửa, DB bản thử sẽ được khởi tạo lại.

### B11 – Lịch sử mỏng · Vừa (ưu tiên)

- Toàn hệ thống chỉ có 1 đơn "đã đá" (06/12), 2 đơn "bùng" (19/11, 29/11), 1 đơn hủy cũ, 1 đơn bị từ chối. Từ 19/11 đến 07/12 gần như không có đơn nào.
- Hệ quả: tab lịch sử của khách, độ uy tín (R10) và số liệu của chủ sân gần như trống với người mới mở.
- Quyết định: sửa cùng B10.

### B13 – Đường dẫn có mã phần trăm hỏng trả 500 · Vừa

- Các bước: `GET /api/venues/%FF` (không cần đăng nhập). Cũng vậy với mọi route có `:id` đã thử (9/9).
- Mong đợi: 400 hoặc 404.
- Thực tế: 500 `{"error":"Lỗi hệ thống, vui lòng thử lại sau"}`. Không lộ nội dung, nhưng là lỗi 5xx do người ngoài gây ra được và sẽ làm bẩn log lỗi.
- Quyết định: sửa.

### B16 – Chủ sân: đồng hồ hạn nhận báo giá hiện "Còn 1998:37" · Vừa

- Các bước: `chusan2` → Khách nhờ báo giá → tin đang chờ (hạn 18:00 10/12).
- Mong đợi: cùng cách ghi với phía khách ("33 giờ 24 phút").
- Thực tế: "Còn 1998:37" (phút:giây của hơn 33 giờ). Mới có 1 tin để thử.
- Ảnh: `docs/qa/be/chusan-bg-dem-nguoc.png`.
- Quyết định: sửa.

### B19 – Nhật ký admin ghi sai lý do hết hạn · Vừa

- Các bước: admin → Nhật ký, xem các đơn hết hạn vì khách chưa chuyển khoản (SN01154, SN01135, SN01133, SN01132).
- Mong đợi: thao tác ghi đúng lý do, ví dụ "Quá hạn chuyển khoản" (R5).
- Thực tế: cột thao tác ghi "Quá hạn, chủ sân chưa trả lời", trong khi cùng dòng đó ghi chú là "Quá hạn giữ chỗ chưa chuyển khoản" và trạng thái đi từ "Đã có sân" sang "Quá hạn". Ô lọc "Thao tác" cũng chỉ có một mục cho cả hai loại quá hạn. 4/4 đơn.
- Ảnh: `docs/qa/be/admin-logs-1440.png`.
- Quyết định: sửa nhãn.

### B20 – Tab "Đã qua" chứa đơn của ngày chưa tới · Vừa

- Các bước: `khach1` → Lịch đặt của tôi → tab "Đã qua".
- Thực tế: tab chứa cả đơn quá hạn và đã hủy có giờ đá ở 11/12 (hai ngày nữa). Tên tab nói về thời gian, nội dung lại xếp theo trạng thái đơn.
- Ảnh: `docs/qa/be/lich-dat-da-qua.png`.
- Quyết định: sửa cho tab khớp nội dung.

### B18 – Chủ sân không nhận thông báo khi có đơn ở sân tự xác nhận · Vừa

- Các bước: `khach1` đặt Thủ Đức Riverside (sân tự xác nhận của `chusan2`), đơn SN01131. Mở Thông báo của `chusan2`.
- Thực tế: không có dòng nào cho đơn này; chỉ sân cần duyệt mới sinh thông báo "chờ bạn đồng ý". Chủ sân vẫn thấy đơn trong Lịch sân.
- PRD không nói rõ. Quyết định: chủ sân sẽ nhận thông báo trong web cho trường hợp này.

### Lỗi Nhẹ và mục do cấu hình

| Mã | Mô tả | Ở đâu | Bằng chứng | Quyết định |
|---|---|---|---|---|
| B03 | Link trong thư thật trỏ về tên miền công khai (đang là bản dữ liệu mẫu), không phải bản thử: mã xác nhận và `/booking.html?id=1134` không dùng được ở đó. Do cấu hình địa chỉ công khai cố định; sẽ đúng sau khi chuyển tên miền. | Cả ba loại thư | Mục 9 | Không sửa, bản thử chỉ là tạm. |
| B04 | Thư giữ chỗ và thư hủy không ghi tên sân, tên khách, người hủy, lý do. | Thư | Mục 9 | Giữ: thư không mang chữ tự do; chỉ cần mã đơn, giờ, tiền, link. |
| B05 | Trang Tài khoản của tài khoản demo vẫn mời "Gửi lại mail xác nhận", "Đổi email" dù chắc chắn bị từ chối, và ghi "Email chưa xác nhận". | Tài khoản | `demo-gui-lai.png`, `demo-doi-email.png` | Sửa. |
| B06 | Hết phiên giữa lúc đặt: không có câu nói phiên đã hết hạn, ghi chú đã gõ bị mất. | Hộp xác nhận đặt | `het-phien-hop-dat.png`, `het-phien-quay-lai.png` | Sửa. |
| B07 | Chuông của chủ sân mẫu 191–301 chưa đọc, khách mẫu 39–45. | Thanh trên | `chusan-ds-thuduc-390.png` | Sửa (cùng B10). |
| B08 | `/styleguide` trả 200 trên bản thật (trang nội bộ). `/js/api-mock.js` cũng tải được. | Máy chủ tĩnh | `qa/be/api/surface.mjs` | Sửa. |
| B09 | `POST /api/matches/:id/topup-received` kiểm trạng thái trước quyền: người không liên quan nhận 409 thay vì 403. Không ghi gì. | API kèo | `qa/be/api/result-authz-afd75ff.md` | Sửa. |
| B12 | Admin, Lịch đặt chỉ hiện 200 đơn mới nhất. Giao diện có nói rõ ("Đang hiện 200 đơn mới nhất trong 1147 đơn. Gõ mã đơn, tên, số điện thoại hoặc chọn trạng thái để tới đơn cũ hơn."), nhưng không có lọc theo ngày và không có trang kế: chọn "Quá hạn" vẫn chỉ 200/554; hôm nay có 279 đơn. | Admin, Lịch đặt | `admin-lichdat-390.png` | Thêm lọc theo ngày. |
| B14 | Thân JSON 60KB → 500 thay vì 413. | API | `qa/be/api/csrf-ids-session.mjs` | Sửa. |
| B15 | Ép kiểu lỏng: `courtId: [1]` vẫn tạo đơn; `/api/bookings/0x10` đọc ra đơn 16 của chính người gọi. Không vượt quyền. | API | như trên | Sửa. |
| B17 | Lưới Lịch sân: nhãn đỏ "Bây giờ 08:37" che chữ "Đã qua" của ô 08:00. | Chủ sân, Lịch sân | `g10-lichsan-1920.png` | Sửa. |
| B21 | Chủ sân demo vào màn Hôm nay: sân mặc định (Hoàng Gia) báo "Không có việc cần làm · 0 giờ đá hôm nay · Hôm nay chưa có lịch đặt"; không sân nào có đơn chờ đồng ý. Danh sách của Hoàng Gia: 14 trên 18 đơn là hủy, từ chối, quá hạn. Sân Phong Sơn Hùng Vương thì có đơn hôm nay nên trông đang chạy. | Chủ sân, Hôm nay | `chusan-homnay-390.png`, `chusan-ds-quahan-390.png` | Gộp vào việc làm lại dữ liệu mẫu (B10). |
| B22 | Độ uy tín của `khach1` (tài khoản demo dùng chung) đang 1/2 vi phạm trong 60 ngày: một người thử hủy sát giờ thêm lần nữa là mọi người dùng `khach1` sau đó phải chờ duyệt ở mọi sân. | Lịch đặt của tôi | | Tài khoản demo dùng chung sẽ không bị tính uy tín. |

Ảnh nằm trong `docs/qa/be/`.

### Giới hạn đã biết (đã có quyết định, không tính là lỗi)

- Sai mật khẩu 10 lần thì cặp (tài khoản, IP) bị khóa 15 phút, kể cả khi sau đó gõ đúng. Người cùng mạng có thể khóa một tài khoản thật 15 phút. Chấp nhận.
- Trần 300 lượt đăng nhập mỗi 15 phút cho một IP, tính chung cho cả lớp nếu vào từ một mạng. Giữ: đủ cho 40–60 người đăng nhập vài lần.
- Demo thanh toán trên bản thật: chủ sân bấm "Đã nhận tiền" bằng tay; không có SePay, không có nút giả lập.

## 5. Kiểm lại G01–G20 trên bản thật

Image `afd75ff`, giao diện, 08:30–08:50.

| Mã | Trạng thái | Thấy gì trên bản thật |
|---|---|---|
| G01 đồng hồ đếm ngược | Hết (có giới hạn) | Mã đã tính theo giờ thật (`js/ui/page.js:42`) và vẽ lại khi tab hiện lại. Hai phép thử: (1) đẩy giờ trình duyệt lên 20 phút rồi cho tab hiện lại: dòng hạn đổi ngay thành "Đã quá giờ chuyển khoản (08:47), đơn hết hạn." và trang hỏi lại server; (2) đơn SN01154 hạn 09:03:28, để tab ở nền 15 phút, 09:03:45 quay lại: "Quá hạn · Chưa chuyển khoản", không còn QR. `g01-tab-nen-het-han.png`. Giới hạn: tab nền của Chrome không đầu không bị đóng băng như điện thoại thật; chưa thử điện thoại thật. |
| G02 Tìm sân lúc khuya | Chưa kiểm được | Cần giờ khuya. Mã có nhánh "Hôm nay đã hết giờ đá, đang xem ngày mai" (`js/venues.js`). |
| G03 tìm không dấu | Hết | "ty do" → Tý Đô. `g03-tim-khong-dau.png` |
| G04 khung admin với người không phải admin | Hết | Chỉ còn "Màn này dành cho quản trị viên. Tài khoản hiện tại không phải quản trị viên." hoặc "Bạn chưa đăng nhập." |
| G05 F5 ở trang xác nhận email | Đổi dạng | Vẫn ra "Liên kết không hợp lệ" nhưng có thêm câu "…hãy mở lại liên kết trong email xác nhận." Mở lại link thì xác nhận được. |
| G06 bấm thông báo không đánh dấu đã đọc | Đổi dạng | Bấm đã mở đúng đơn và giảm số chưa đọc. Còn: thông báo "lượt chờ hết hạn" không có link. |
| G07 Back thấy dữ liệu cũ | Hết (phần đặt sân) | Đặt → Back: ô ghi "Bạn đã đặt", hộp đóng, nút không khóa. Phần pass chưa kiểm vì nhận pass là thao tác thật trên DB chung. |
| G08 "Số tiền" thô | Hết | "500.000đ". |
| G09 nhãn trùng | Hết (dữ liệu hiện có) | "Đã có sân · Đã nhận tiền / Chưa nhận tiền". Chưa có lịch điện thoại để xem nhãn đó. |
| G10 lưới Lịch sân cuộn lồng | Hết | Không còn khung cuộn trong trang ở 390 / 1440 / 1920. Lỗi mới B17. |
| G11 link tới giờ đã qua | Hết | "Giờ 06:00 bạn chọn từ trang trước đã qua. Chọn giờ khác bên dưới." |
| G12 từ cũ trong thông báo | Hết | 0 chuỗi "Booking / Slot" trong 44 thông báo của khách và 197 của chủ sân đang có. |
| G13 đường dẫn ghi "#2" | Hết | "Pass sân / Sân Phú Nhuận Arena · 19:00 10/12". |
| G14 câu hủy mâu thuẫn | Hết | "Hủy miễn phí: bạn chưa chuyển khoản nên không mất tiền (…)". |
| G15 vùng bấm nhỏ | Hết phần chính | Còn 2 link nguồn ngoài cao 16px ở trang sân. |
| G16 địa chỉ dính sau câu hiệu lực giá | **Còn** | "Giá này có hiệu lực đến 17:00 11/12. 206/6 Đ. Đào Trí…" `g16-bao-gia.png` |
| G17 link đơn sân người khác; `/products.html?date=` | Đổi dạng | Đơn của người khác đã báo rõ "Không tìm thấy…" (nhưng xem B02). Còn: `/products` vẫn đổi thành `/products.html?date=…`. |
| G18 lệch lưới ở 1920 | Hết phần đầu trang | Chưa nhìn dải "Giải đang đá". `trangchu-1920.png` |
| G19 ô lọc nhật ký ghi mã nội bộ | Hết | Ô lọc "Thao tác" toàn tiếng Việt. Lỗi mới ở cùng chỗ: B19. `admin-nhatky-390.png` |
| G20 dải chip lọc ẩn thanh cuộn | **Còn** | Ở 390 khung 358px chứa 1408px; ở 1440 khung 1272px. `g20-chip-390.png`, `g20-chip-1440.png` |

## 6. Phân quyền

Chạy ở tầng HTTP bằng `node qa/be/api/authz.mjs`, kết quả từng dòng ở `qa/be/api/result-authz-afd75ff.md` (ai, làm gì, mong đợi, mã trả về). **468 lệnh, 0 lệch.** Script dừng ngay nếu một lệnh mong bị từ chối lại trả 2xx; không lần nào dừng. Danh sách route lấy từ `src/routes` của backend (khoảng 95 route).

| Ai | Thử làm gì | Kết quả |
|---|---|---|
| Chưa đăng nhập | Mọi route cần đăng nhập | 401 "Vui lòng đăng nhập". Đạt. |
| Khách | Route của chủ sân và admin | 403 "Bạn không có quyền thực hiện thao tác này". Đạt. |
| Chủ sân | Route của admin và route chỉ dành cho khách (đặt, hủy, lịch của tôi) | 403. Đạt. |
| Admin | Route của chủ sân (duyệt, chặn giờ, lịch điện thoại, sửa sân, giải) và của khách | 403. Đạt (đúng PRD: admin không làm thay). |
| Khách B (`khach2`, `khach3`) | Đọc 25 lịch đặt của khách A; hủy, sửa tài khoản nhận lại tiền, đăng pass trên đơn của A, kể cả đơn đang sống | 404. Đạt. |
| Khách B | Tin nhờ báo giá, hàng chờ, pass, kèo, thông báo của khách A | 404 / 403. Đạt (một route trả 409: B09). |
| Chủ sân B (`chusan2`) | Sân, lịch đặt (duyệt, từ chối, hủy, ghi tiền, trả lại tiền, điểm danh), lịch điện thoại, chặn giờ, sân con, giải, báo giá, pass, kèo của chủ sân A | 403 / 404, kể cả trên đơn đang sống. Đạt. |
| Chủ sân B | Lọc `?venueId=` bằng sân của A | 0 đơn. Danh sách sân của hai chủ không giao nhau. Đạt. |
| Bất kỳ | Gửi kèm trường thừa khi đặt: `userId`, `role`, `price: 1`, `status`, `paymentStatus: paid`, `discountPercent: 100`, `expiresAt`… | Bị bỏ qua: đơn ra đúng người, đúng giá, chưa trả tiền. `ownerId` khi sửa sân: không đổi chủ. Đạt. |
| Người không phải admin (giao diện) | Mở `/admin`, `/admin-bookings`, `/admin-logs` | Chỉ thấy câu báo và nút Đăng nhập. Đạt. |

Giới hạn của bằng chứng: lệnh ghi lên dữ liệu người khác ưu tiên chọn đơn đã kết thúc để không gây hại nếu hỏng, cộng một số đơn sống do chính lượt thử tạo ra. Thao tác ghi của admin lên đơn (hủy, ghi nhận tiền) không chạy ở lượt này.

## 7. Nhiều phiên, hết phiên, mất mạng, 429

| Việc | Kết quả | Chi tiết |
|---|---|---|
| Hai khách tranh một giờ, tầng HTTP | Đạt | `khach2` và `khach3`, hai phiên, hai lệnh `POST /api/bookings` bắn cùng lúc: 5 vòng ở 5 giờ khác nhau (3 ở sân tự xác nhận, 2 ở sân cần duyệt), mỗi vòng đúng 1 × 201 và 1 × 409 "Giờ này vừa có người khác đặt…". Vòng 6 lệnh cùng lúc: 1 × 201, 5 × 409. Sau mỗi vòng lịch chỉ có 1 đơn giữ ô. `qa/be/api/race.mjs`, `race2.mjs`, `result-race.json`. |
| Hai khách tranh một giờ, giao diện | Đạt | `khach1` mở hộp xác nhận, `khach2` đặt trước, `khach1` bấm "Đặt sân" → "Giờ này vừa có người khác đặt, bạn chọn giờ khác nhé", hộp đóng, ô thành "Đã đặt · Báo tôi khi trống". 1 lần. `dat-mat-gio.png` |
| Một khách bấm hai lần | Đạt | Hai lệnh cùng lúc: 201 + 409. Có khóa chống trùng: 201 + 200 cùng một đơn. |
| Khách đặt, chủ sân ở phiên khác thấy ngay | Đạt | Tầng HTTP: đơn có ở danh sách, ô lịch và thông báo của chủ sân ngay lần hỏi đầu (khoảng 200 ms). Giao diện: `chusan2` thấy "SN01131 · … · Chưa nhận tiền · Chuyển khoản trước 08:45 · Còn 13:50" kèm nút "Đã nhận tiền", "Hủy". Lỗi liên quan: B02, B18. |
| Hết phiên giữa lúc đặt | Đạt, có ghi chú | Xóa cookie khi hộp xác nhận đang mở rồi bấm "Đặt sân": chuyển sang đăng nhập có dòng "Đang đặt <sân> · <sân con> · ngày lúc 16:00", đăng nhập xong về đúng ô và hộp mở lại. Ghi chú: B06. |
| Cookie phiên hỏng hoặc cũ | Đạt | Cookie rác, 8KB, sai chữ ký, hai cookie cùng tên: coi như chưa đăng nhập, 401, không lộ gì. Cookie đổi sau khi đăng nhập. Sau đăng xuất cookie cũ không dùng lại được. |
| Tài khoản bị admin khóa | Đạt | Thử trên tài khoản QA: phiên đang mở mất hiệu lực ngay (đọc và ghi đều 401); đăng nhập mới → 403 "Tài khoản đã bị khóa, vui lòng liên hệ quản trị viên"; mở khóa xong phải đăng nhập lại, vào bình thường. |
| Mất mạng lúc đặt | Đạt | Ngắt mạng rồi bấm "Đặt sân": "Không kết nối được tới máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.", nút bật lại; có mạng bấm lại ra đúng 1 đơn. Chưa thử được ca yêu cầu đã tới server nhưng mất phản hồi. `mat-mang-dat.png` |
| CSRF | Đạt | 6 route ghi × (thiếu token, token sai, token của phiên khác) × 2 vai = 36 lệnh đều 403. Gửi kiểu form từ trang ngoài không token: 403. Đăng nhập, đăng xuất không token: 403. Cookie `SameSite=Lax`. |
| Sai mật khẩu nhiều lần (429), tầng HTTP | Đạt | Lần sai 1–10: 401. Lần 11: 429 "Số điện thoại hoặc email này đã nhập sai mật khẩu quá nhiều lần từ mạng của bạn. Thử lại sau 15 phút.", `Retry-After: 900`. Trong lúc bị chặn mật khẩu đúng cũng 429. Khóa từ 08:36:50, đăng nhập đúng lúc 08:52:05 → 200: tự nhả đúng hạn. Tài khoản demo được miễn trần này. |
| 429 trên giao diện | Đạt | Gõ sai 11 lần cho một địa chỉ bịa: lần 1–10 "Số điện thoại/email hoặc mật khẩu không đúng"; từ lần 11 "Số điện thoại hoặc email này đã nhập sai mật khẩu quá nhiều lần từ mạng của bạn. Thử lại sau 15 phút." Nút không bị khóa. Đăng nhập `khach1` ngay sau đó vào bình thường: chỉ địa chỉ bị gõ sai mới bị chặn. Địa chỉ không tồn tại cũng bị đếm như địa chỉ thật, nên không dò được tài khoản nào có thật. `429-dang-nhap.png` |
| Đầu vào lạ | Đạt, có lỗi | 126 lệnh đọc và 12 lệnh ghi với id âm, chữ, rất lớn, mảng, chuỗi kiểu SQL: lỗi trả JSON gọn, không lộ stack hay tên bảng. Giá sân âm, chữ, quá lớn: 400. Lỗi: B13, B14, B15. |
| Bề mặt thừa | Đạt, có lỗi | `/mock/*.json`, `/api/dev/*`, `/.env`, `/.git/config`, `/package.json`, `/src`, `/docs`, `/scripts`, `/e2e`, `/qa`: 404. Lỗi: B08. Có HSTS, `X-Frame-Options: DENY`, `nosniff`, CSP `script-src 'self'`; cookie `HttpOnly; Secure`, hạn 7 ngày. |
| Image bị thay giữa chừng | Không gặp lỗi | Image được thay một lần (khoảng 09:12) trong lúc không có phép thử nào đang chạy; các phiên đăng nhập cũ vẫn dùng được sau khi thay, dữ liệu giữ nguyên. Chưa quan sát được một thao tác rơi đúng vào 6 giây gián đoạn. |

## 8. Tài khoản demo

Image `afd75ff`.

| Việc | Kết quả |
|---|---|
| Khối demo ở trang đăng nhập | Chỉ có "Khách hàng" (`khach1`) và "Chủ sân" (`chusan2`). `/api/meta` cũng chỉ trả hai tài khoản này. Đạt. |
| Tài khoản admin mẫu với mật khẩu mẫu | 401. Đạt. |
| Đổi email (`khach1`, `chusan2`) | Bị từ chối: "Đây là tài khoản demo dùng chung nên không đổi được email hay gửi mail xác nhận. Hãy đăng ký tài khoản riêng của bạn để dùng tính năng này." Tải lại, email không đổi. Giao diện và HTTP (403). Đạt. Ghi chú B05. |
| Gửi lại thư xác nhận (`khach1`) | Bị từ chối cùng câu, không thư nào đi. Đạt. |
| Đổi mật khẩu | Giao diện không có chỗ đổi; không có route nào (11 đường thử đều 404). Đạt. |
| Đổi tài khoản nhận tiền của sân (`chusan2`) | Trên `afd75ff`: **đổi được, lỗi B01.** Trên `c964e9c`: bị khóa ở cả giao diện và server (mục 13). |

## 9. Email thật

Buổi sáng dùng đúng 3 thư, tới một hộp thư dùng một lần (2 thư nữa sau khi khởi tạo lại DB: mục 13). Cả ba từ `ggo.datsan@gmail.com`, có bản HTML và bản chữ, tới trong dưới 20 giây.

| # | Giờ | Tiêu đề | Nội dung chính |
|---|---|---|---|
| 1 | 08:29:46 | Xác nhận email đăng ký GGO | "Bấm nút bên dưới để xác nhận email đăng ký tài khoản GGO. Liên kết có hiệu lực 24 giờ. Nếu không phải bạn đăng ký, hãy bỏ qua thư này." |
| 2 | 08:32:51 | Đã giữ chỗ SN01134 | Mã đặt sân, "Giờ đá: 22:00 ngày 11/12/2026", "Số tiền: 450.000đ", "Thanh toán trước: 08:47", link "Xem đặt sân". |
| 3 | 08:33:06 | Đã hủy đặt sân SN01134 | Mã đặt sân, giờ đá, link. |

- Thư 1: đăng ký tài khoản "QA test GGO" → thư tới → mở link (đổi tên miền sang bản thử, giữ nguyên mã) → thanh địa chỉ tự xóa mã → F5 trước khi bấm: "Liên kết không hợp lệ… hãy mở lại liên kết trong email xác nhận." → mở lại link, bấm "Xác nhận email": "Email đã được xác nhận · Cảm ơn bạn. Mail thông báo đặt sân sẽ được gửi tới email này." → mở lại lần ba: vẫn câu đó. `/api/auth/email` trả `verified: true`. Ảnh `g05-mo-link.png`, `g05-f5.png`, `g05-xacnhan.png`, `g05-lan3.png`.
- Thư 2 và 3: chỉ đi sau khi email đã xác nhận, đúng thiết kế. Đặt đơn SN01134 (ghi chú "QA test") rồi hủy.
- Ghi chú: B03 (link trỏ về tên miền công khai), B04 (thư không ghi tên sân).
- Chưa kiểm: thư "đã nhận tiền", thư "bị từ chối", thư cho chủ sân mới do admin tạo (hết hạn mức 3 thư).

## 10. Dữ liệu có giống đang vận hành không

Số đo lúc 08:40–08:45 qua phiên admin (`qa/be/api/data-snapshot*.mjs`). Giờ server trùng giờ máy.

| Ngày bắt đầu | Đã có sân | Hết hạn giữ chỗ | Khác |
|---|---|---|---|
| 08/12 | 4 | 0 | |
| 09/12 (hôm nay) | 144 | 135 | |
| 10/12 | 139 | 116 | hủy 1, từ chối 1, đang ghép kèo 2, đã pass 1 |
| 11/12 | 128 | 121 | đang ghép kèo 1, 12 đơn QA đã hủy |
| 12/12 | 160 | 177 | |
| 13/12 | 0 | 0 | |

- Có: lịch hôm nay và ba ngày tới ở 40 sân; 3 kèo đang mở, 4 pass đang mở, 4 tin nhờ báo giá đang mở và 1 đã chọn; 3 giải (1 đang đá, 1 đã công bố, 1 xong). Trong 575 đơn đã có sân, 569 đã nhận tiền.
- Thiếu: B10 (nửa số đơn là "hết hạn"), B11 (lịch sử mỏng), B07 (thông báo dồn).
- Nhìn bằng mắt người dùng: trang chủ, tìm sân, pass, kèo, giải, nhờ báo giá đều có nội dung và ngày tháng không lệch (hôm nay, mai, kia còn 1020 / 1320 / 1337 giờ trống). Chỗ làm web trông bỏ hoang: màn Hôm nay của sân mặc định của chủ sân demo (B21), danh sách chủ sân toàn "Quá hạn" (B10), tab "Đã qua" của `khach1` có 14 trên 18 đơn là "Quá hạn" (B10, B20), chuông "99+" (B07).
- Không còn dấu vết bản dữ liệu mẫu trên 25 trang đã quét: không có "Bản demo", "(mô phỏng)", nút mô phỏng chuyển khoản. Trang đăng nhập chỉ còn khối "Tài khoản demo dùng chung" với hai nút.
- Đo lại lúc 10:28 (image `c964e9c`, DB chưa khởi tạo lại): vẫn như trên, 554 trên 1150 đơn là "hết hạn" (mục 13).

## 11. Khổ màn

Đo `scrollWidth = clientWidth` và xem ảnh, image `afd75ff`.

| Trang | 390 | 1440 | 1920 |
|---|---|---|---|
| Trang chủ, Tìm sân, Chi tiết sân, Trang đơn, Lịch đặt của tôi, Thông báo | Không tràn | Không tràn | Không tràn |
| Chủ sân: Hôm nay, Lịch sân (lưới và danh sách), Cài đặt, Khách nhờ báo giá | Không tràn | Không tràn | Không tràn |
| Admin: Tài khoản, Lịch đặt, Nhật ký | Không tràn | Không tràn | Chưa xem |

Không thấy chữ đè hay bị cắt ngoài G20 (dải chip lọc) và B17 (nhãn "Bây giờ"). Ảnh 1920: `trangchu-1920.png`, `trangchu-giai-1920.png`, `homnay-1920.png`, `g10-lichsan-1920.png`. Lượt này không chạy lại bộ quét 38 trang × 3 khổ của bản dữ liệu mẫu vì bộ đó đăng nhập bằng công cụ demo không có trên bản thật.

## 12. Bộ e2e

`e2e/f-live-smoke.mjs` là flow duy nhất viết cho bản thật (đăng nhập bằng form, không dùng công cụ demo). Chạy với `U=http://127.0.0.1:3041`, trình duyệt là Chromium không đầu đi kèm Playwright (headless shell bản 1255), tuần tự, image `afd75ff`.

| Khổ | Giờ | Kết quả |
|---|---|---|
| 390 | 09:06 | 5/5 bước xanh, không lỗi console: đăng nhập `khach1` bằng form → đặt một giờ cách hơn 24 giờ (SN01155) → trang đơn ghi "Đang giữ sân · chuyển khoản trước 09:21" → hủy, trả lại 100% → đăng xuất. |
| 1280 | 09:07 | 5/5 bước xanh, không lỗi console (SN01156). |

Các flow còn lại của bộ e2e mở đầu bằng việc đặt lại dữ liệu và chỉnh đồng hồ qua công cụ demo (`api.proto.resetDemo`). Bản thử không mở công cụ đó (`/api/dev/*` trả 404) và cũng không được phép đặt lại dữ liệu chung, nên lượt này không chạy. Chúng đã xanh trên bản dữ liệu mẫu (`docs/QA-REPORT.md` mục 7).

## 13. Kiểm lại trên bản cuối

### B01 trên image `c964e9c` (09:14–09:18): đã hết

| Phép thử | Kết quả |
|---|---|
| `chusan2`, `PUT /api/owner/venues/2` kèm cả ba trường ngân hàng | 403 "Đây là tài khoản chủ sân demo dùng chung (mật khẩu ai cũng biết) nên không đổi được tài khoản nhận tiền: khách chuyển khoản sẽ về đúng tài khoản này. Chủ sân thật cài tài khoản nhận tiền riêng của họ." |
| Chỉ một trong ba trường; mô tả kèm ba trường ngân hàng | 403 cả bốn lệnh |
| Các nhóm khác: mô tả, giờ mở / đóng, điện thoại, luật hủy | 200 cả bốn (gửi đúng giá trị đang có, đọc lại không đổi) |
| `chusan1`, sân 1, cùng 9 lệnh | Cùng kết quả: 5 lệnh ngân hàng 403, 4 lệnh khác 200 |
| `chusan2` tạo sân mới kèm tài khoản ngân hàng (`POST /api/owner/venues`) | 403, số sân trước và sau vẫn 19 |
| Giao diện, `chusan2` → Cài đặt sân → Hoàng Gia → "Tài khoản nhận tiền (mã QR)" | Ba ô bị khóa, mục không còn nút Lưu, có dòng giải thích. Nhóm "Thông tin sân" vẫn lưu được (sửa ô Giới thiệu, đọc lại thấy đổi, trả về như cũ). `c964-khoa-tk.png`, `c964-luu-mota.png` |
| Mã QR phía khách | `khach1` đặt SN01157 ở Hoàng Gia, `chusan2` đồng ý, khối chuyển khoản hiện đúng ngân hàng, chủ tài khoản và số tài khoản (ba số cuối 163) như dữ liệu gốc. Đọc tham số trên ảnh QR, không quét bằng ứng dụng ngân hàng. |

Đối chiếu dữ liệu: lúc 09:13:59, ba trường ngân hàng của cả 19 sân của `chusan2` và 21 sân của `chusan1` trùng dữ liệu gốc (`mock/venues.json` của backend). Số giả do QA gõ lúc tìm ra lỗi chỉ nằm trên DB 8 giây (08:29:20–08:29:28).

Theo mã `c964e9c`, tiền pass và tiền ghép kèo cũng đi về tài khoản của sân; không có chỗ nào khác để người dùng đặt nơi nhận tiền.

Quan sát chưa tái hiện (thấy 1 lần): khi lưu ô Giới thiệu lần đầu, dòng báo đọc được là "Chưa có thay đổi" dù dữ liệu đã đổi.

### Bảng phân quyền trên image `c964e9c` (10:26–10:28): đạt

Chạy lại `node qa/be/api/authz.mjs`: **491 lệnh, 0 lệch** (script được bổ sung lệnh trong buổi kiểm nên nhiều dòng hơn con số 468 báo lần đầu). Kết quả từng dòng: `qa/be/api/result-authz-c964e9c.md`; trên `afd75ff`: `qa/be/api/result-authz-afd75ff.md` (script ghi ra `result-authz.md`, hai tệp này là bản đổi tên theo image).

### Số liệu theo ngày (10:28, image `c964e9c`): chưa đổi

Lúc 10:28 DB của bản thử chưa được khởi tạo lại: 1150 đơn, trong đó hết hạn 554, chuông của `chusan1` 307 chưa đọc. Phần kiểm lại dữ liệu vì vậy làm ở lượt dưới.

### Sau khi DB được khởi tạo lại (12:50): image `2eca75c` rồi `18453c4`

DB được khởi tạo lại lúc 12:50–12:51 với dữ liệu mẫu mới. Image `ggo-api:2eca75c` chạy tới 12:56, `ggo-api:18453c4` từ 12:56 (DB giữ nguyên; đọc `vps.sh status` lúc 12:53, 12:58, 12:59, 13:01). Giờ ghi dưới đây lấy từ đồng hồ máy.

**Số liệu (12:54, `2eca75c`, `qa/be/api/data-2eca75c.mjs`), đối chiếu với số người sửa tự đọc từ DB lúc 12:52:**

| Con số người sửa báo | Đo qua API | Kết luận |
|---|---|---|
| 418 người dùng | 419 | Khớp: dư 1 là tài khoản QA đăng ký 12:53 |
| Đơn từ 18/11 tới 12/12 | 18/11 → 12/12, tổng 7354 | Khớp |
| Đã đá 5618; bùng 89; hủy 394 | 5618; 89; 394 | Khớp |
| Hết hạn 86, trong đó 1 đơn trong 24 giờ qua | 86; 1 | Khớp. Rải theo ngày tạo, tối đa 7 mỗi ngày, không còn dồn một đợt |
| Đã có sân và đã trả 1150; chưa trả 6 | 1150; 7 | Khớp: dư 1 là đơn QA SN07355 |
| Chờ đồng ý 6; chờ đồng ý mà đã qua giờ 0 | 6; 0 | Khớp |
| `chusan2` có 4 đơn chờ đồng ý | 5 | Khớp: dư 1 là đơn thử id 7354 của người sửa |
| Mỗi tài khoản mẫu tối đa 5 thông báo chưa đọc | `khach1` 6, `chusan1` 6, còn lại ≤ 4 | Dữ liệu gốc đúng 5; cái thứ sáu sinh sau khởi tạo (đơn thử 12:51, đơn QA 12:54) |
| `chusan2` có 13 giờ đá hôm nay | Giao diện ở sân mặc định ghi 12 | Khác cách đếm; không cần khớp |

Mỗi ngày từ 18/11 tới 07/12 có 221–447 đơn, phần lớn đã đá, bùng 1–10, hủy 9–26, hết hạn 0–14; cuối tuần đông hơn rõ. Hôm nay 279 đơn (đã có sân 255, đã đá 22), 10/12: 280, 11/12: 260, 12/12: 372. Không có đơn chờ đồng ý quá giờ, không có đơn đã đá ở tương lai. Còn 2 đơn đã có sân, đã trả, giờ đá tối 08/12 (id 1169, 1170) chưa có kết quả. Kèo mở 2, pass mở 3, tin báo giá 3 mở và 1 đã chọn, giải 3.

**Nhìn bằng mắt người dùng (12:53–12:58, khổ 390):** `chusan2` vào Hôm nay thấy "5 việc cần làm · 12 giờ đá hôm nay"; danh sách Hoàng Gia 164 đơn (chờ đồng ý 5, đã có sân 41, đã đá 104, hủy / từ chối / quá hạn 14); chuông 4 chưa đọc. `khach1`: Sắp tới 4 (trên `18453c4`: 7, có SN07356 "Đã có sân · Đã chuyển khoản"), Đã kết thúc 10 (8 đã đá từ 19/11 tới 08/12). Trang chủ và Tìm sân có giờ trống, kèo, 2 giải đang đá. Ảnh `moi-*.png`. Ghi chú: lưới Lịch sân của Hoàng Gia sáng nay không có đơn đã đá nào, 16–23h thì kín, nhìn hơi dàn dựng nhưng không sai.

**Phân quyền (12:59:32, `18453c4`):** 472 lệnh, 0 lệch (84 × 401, 237 × 403, 115 × 404, 13 × 400, 23 × 200 của chính chủ). `qa/be/api/result-authz-18453c4.md`. Script được sửa cho dữ liệu mới: chọn đơn đã kết thúc bằng bộ lọc trạng thái; các id tin báo giá, pass, kèo, giải được đối chiếu lại đúng chủ.

**B01 (12:55 trên `2eca75c`, 12:59:39 trên `18453c4`):** 21/21 lệnh đạt ở mỗi lần (`qa/be/api/bank-lock.mjs`): mọi kiểu sửa có trường ngân hàng, kể cả rỗng và null, đều 403; các nhóm khác 200; tạo sân mới kèm ngân hàng 403. Giao diện: ba ô bị khóa, không có nút Lưu, có dòng giải thích (`moi-chusan-khoa-tk-390.png`). Chưa thử tạo sân không kèm ngân hàng vì sẽ để lại một sân thật không xóa được.

**e2e `f-live-smoke` (12:59:57–13:00:35, `18453c4`, Chromium không đầu bản 1255):** 5/5 bước xanh ở 390 và ở 1280, không lỗi console (SN07359, SN07361, đã hủy).

**Thư (12:53–12:54, `2eca75c`), thêm đúng 2 thư thật, tổng cả ngày 5:** đăng ký tài khoản QA mới → thư "Xác nhận email đăng ký GGO" tới 12:53:54 → gửi mã trong thư lên `POST /api/auth/email/confirm`: 200; gửi lại lần hai: 200; mã sai: 400 "Liên kết xác nhận không hợp lệ" → đặt SN07355 → thư "Đã giữ chỗ SN07355" tới 12:54:23 có mã đơn, giờ đá, "400.000đ", "Thanh toán trước: 13:09", link tới đơn. Link trong cả hai thư vẫn về tên miền công khai (B03, không sửa). Thư hủy và thư đã nhận tiền không kiểm lại được trong hạn mức thư. Đơn SN07355 được để tự hết hạn lúc 13:09; lúc 13:37 hộp thư vẫn đúng 5 thư, tức hết hạn giữ chỗ không sinh thư.

**Trạng thái từng lỗi trên dữ liệu mới:**

| Mã | Trạng thái | Thấy gì (image) |
|---|---|---|
| B01 | Hết | Như trên (`2eca75c`, `18453c4`) |
| B02 | Hết | `chusan2` đang chọn Thủ Đức Riverside, mở `/owner-bookings?id=7357` (đơn của Hoàng Gia): trang tự chuyển sân, hiện đúng đơn, có dải "Đang xem một lịch đặt theo liên kết". Với đơn của chủ sân khác (id 10) thì vẫn chặn đúng: 6 lượt mở (hai dạng link, bấm từ chuông, ở hai sân đang chọn khác nhau, 13:01–13:02) đều ra "Không tìm thấy lịch đặt này trong sân bạn đang xem.", không hiện dòng đơn nào, sân đang chọn không đổi (`18453c4`, `moi-link10-*.png`) |
| B03 | Còn, đã quyết không sửa | Link trong thư vẫn về tên miền công khai |
| B04 | Giữ theo quyết định | Thư giữ chỗ có mã đơn, giờ, tiền, link |
| B05 | Hết | Trang Tài khoản của `khach1` chỉ còn email và dòng giải thích (`2eca75c`) |
| B06 | Hết | "Phiên đăng nhập đã hết hạn nên chưa đặt được. Đăng nhập lại để tiếp tục, ghi chú của bạn được giữ."; đăng nhập lại, hộp mở lại, ghi chú còn nguyên (`2eca75c`) |
| B07 | Hết | Chuông tài khoản mẫu tối đa 5 chưa đọc lúc khởi tạo |
| B08 | Hết | `/styleguide`, `/styleguide.html` → 404. `/js/api-mock.js` vẫn tải được |
| B09 | Hết | 403 "Chỉ hai đội trong kèo mới thao tác được" (`18453c4`) |
| B10, B11 | Hết | Bảng số liệu ở trên |
| B12 | Đã giảm nhẹ, chấp nhận | Admin có ô "Ngày đá", lọc đúng; ngày 10/12 có 281 đơn vẫn chỉ hiện 200, không có trang kế (`18453c4`) |
| B13 | Hết | `%FF`, `%`, chuỗi UTF-8 hỏng → 400 "Đường dẫn không hợp lệ" trên 9/9 route (`18453c4`) |
| B14 | Hết | 51KB, 60KB, 200KB → 413 "Dữ liệu gửi lên quá lớn" |
| B15 | Hết | `courtId` mảng, đối tượng, `"0x1"`, `"1e0"` → 400; `/api/bookings/0x10` → 400 |
| B16 | Hết | "Hạn nhận báo giá 18:00 10/12 · Còn 29 giờ 5 phút" lúc 12:55 |
| B17 | Hết | Vạch "bây giờ" là gạch mỏng giữa hai ô, không che chữ |
| B18 | Hết | `khach1` đặt SN07358 ở sân tự xác nhận: chuông `chusan2` tăng, dòng "… vừa đặt Sân 1 tại Sân bóng Thủ Đức Riverside … Đơn đã tự xác nhận, đang chờ khách chuyển khoản." Tầng HTTP: thông báo có sau khoảng 150 ms |
| B19 | Hết phần đã thấy | Đơn hết hạn vì chưa chuyển khoản ghi "Quá hạn, khách chưa chuyển khoản"; ô lọc có hai nhãn riêng. Chưa thấy mẫu cho nhãn "chủ sân chưa trả lời" |
| B20 | Đã giảm nhẹ, chấp nhận | Tab đổi tên "Đã kết thúc"; còn 1 đơn "Chủ sân từ chối" của ngày mai nằm trong đó, hợp lý theo trạng thái |
| B21 | Hết | Hôm nay của sân mặc định có 5 việc và 12 giờ đá |
| B22 | Không kiểm được trọn luồng | Gián tiếp: `khach3` có 2/2 vi phạm mà `restricted=false`. Không thử hủy sát giờ vì để lại vi phạm thật trên tài khoản dùng chung |
| G16 | Hết | Có dòng riêng "Địa chỉ: …" |
| G17 | Đã giảm nhẹ, chấp nhận | `/products` thành `/products?date=…`, hết đuôi `.html` |
| G20 | Hết ở 390; ở 1440 đã giảm nhẹ, chấp nhận | 390: chip xếp lưới hai cột. 1440: vẫn một hàng cuộn ngang (1432px trong khung 1272px), chip cuối bị cắt, có dải mờ làm dấu hiệu |

**Lỗi mới trên dữ liệu mới (đều Nhẹ, báo sau mốc chốt 10:30):**

| Mã | Mô tả | Quyết định |
|---|---|---|
| B23 | (Hết trên `0da55a3`.) Danh sách thông báo của tài khoản mẫu không theo thứ tự thời gian: API trả theo id giảm dần, mà giờ tạo trong dữ liệu mẫu không tăng theo id (`khach1`: 12:51, 08:20, 08:10, 12:30, 11:50, 12:47, 23:30 hôm trước…). Thông báo sinh khi dùng thật thì đúng thứ tự. | Sửa trong dữ liệu mẫu cuối; kiểm lại sau lần khởi tạo trước giờ mở. |
| B24 | Cài đặt sân: lưu hai lần liền nhau trong khoảng 1 giây thì lần thứ hai không ghi (đọc lại vẫn là giá trị lần đầu). Thấy 2 lần (09:17 trên `c964e9c`, 12:55 trên `2eca75c`). | Chuyển đợt sau. |
| B25 | Thông báo mẫu gửi nhầm chủ sân: thông báo id 8 của `chusan2` ("Khách hủy lịch đặt đã chuyển khoản, cần hoàn 100% tiền.") trỏ tới đơn SN00010 ở sân của `chusan1`. `chusan2` đọc đơn đó qua API bị 403; `chusan1`, người phải trả lại 450.000đ, không có thông báo nào cho đơn này. Rà 14 thông báo có gắn đơn của hai chủ sân và 13 của `khach1`, `khach2`: chỉ dòng này lệch. Phụ: thông báo id 6 của `chusan1` nhắc đánh dấu kết quả cho một đơn đã ở trạng thái đã đá. Đo khoảng 12:57 trên `18453c4`. | Sửa trong dữ liệu mẫu cuối, kèm kiểm tra bất biến; kiểm lại sau lần khởi tạo trước giờ mở. |

### Image cuối của đợt: `0da55a3` (thay lúc 13:31, DB giữ nguyên; kiểm 13:33–13:37)

| Việc | Kết quả |
|---|---|
| B23 thứ tự thông báo | Hết. `/api/notifications` của `khach1` (21), `khach2` (7), `chusan1` (31), `chusan2` (8) đều mới nhất trước. |
| Đơn 1170 | "Đã đá", đã trả. Đúng như người sửa báo. |
| Đơn 1169 | Vẫn "đã có sân", đã trả, giờ đá 19:00 ngày 08/12. Người điều phối xác nhận đây là luật (kèo của đơn chưa chốt), không phải lỗi. Đây là đơn duy nhất đã qua giờ mà chưa có kết quả. |
| `khach1` có đơn sắp tới đã trả | Có: SN07356, 18:00 hôm nay. Lúc 13:36 đó cũng là đơn sắp tới duy nhất của `khach1` (xem ghi chú dưới). |
| Số liệu (13:34, `data-2eca75c.mjs`) | 419 người dùng; 7364 đơn từ 18/11 tới 12/12; đã đá 5619; bùng 89; đã có sân 1151 (đã trả 1150, 1 lịch điện thoại chưa tính tiền); chờ đồng ý 2; hủy 400; hết hạn 98 (12 đơn hết hạn trong 24 giờ qua, đều là đơn giữ chỗ hoặc chờ duyệt sinh sau khởi tạo: dữ liệu mẫu, đơn QA, đơn e2e); không đơn chờ nào quá giờ; không đơn nào tạo sau giờ server. Kèo mở 3, pass mở 4, tin báo giá 3 mở và 1 đã chọn, giải 3. |
| Phân quyền (13:33–13:34) | `node qa/be/api/authz.mjs 0da55a3`: 482 lệnh, 0 lệch. `qa/be/api/result-authz-0da55a3.md`. |
| B01 (13:33) | `bank-lock.mjs`: 21/21 đạt. Khối demo vẫn chỉ có Khách hàng và Chủ sân. |
| e2e `f-live-smoke` (13:36:24–13:37:02, Chromium không đầu bản 1255) | 5/5 bước xanh ở 390 (SN07365) và ở 1280 (SN07366), không lỗi console; hai đơn đã hủy. |

Chưa nhìn lại giao diện trên `0da55a3`: các mục giao diện ở bảng trên là kết quả của `2eca75c` và `18453c4`.

**Ghi chú về dữ liệu mẫu theo thời gian.** Các mục "đang sống" của dữ liệu mẫu tự cạn dần sau khi khởi tạo vì chúng là đơn giữ chỗ 15 phút và đơn chờ duyệt có hạn: 45 phút sau khởi tạo (13:34 so với 12:52), đơn chờ đồng ý còn 2 trên 6 (`chusan1` còn 0, `chusan2` còn 2), đơn sắp tới của `khach1` còn 1 trên 4–7, và chuông chưa đọc tăng lên (`khach1` 17, `chusan1` 23) vì các thông báo hết hạn cộng với hoạt động thử. Nếu DB được khởi tạo sớm hơn giờ mở web nhiều thì khối "Việc cần làm" của chủ sân demo có thể lại gần trống. Người điều phối đã biết phần của `khach1`; phần của chủ sân nêu thêm ở đây.

**Còn phải kiểm sau lần khởi tạo cuối trước giờ mở:** B25 và thông báo id 6 của `chusan1` (hai dòng mẫu sai vẫn còn trên bản thử cho tới lần khởi tạo đó), số thông báo chưa đọc và số việc chờ của tài khoản mẫu ngay sau khởi tạo, rồi chạy lại số liệu, bảng phân quyền, B01 và `f-live-smoke`.

## 14. Chưa kiểm

- **G02** (Tìm sân lúc khuya): cần giờ khuya trên server thật.
- **Điện thoại thật**: đồng hồ đếm ngược khi máy khóa màn hình (G01) mới thử bằng tab nền trên máy tính.
- **Mất mạng sau khi server đã nhận lệnh đặt**: công cụ ngắt mạng chặn trước khi gửi nên chưa tạo được ca này trên giao diện. Ở tầng HTTP, gửi lại cùng khóa chống trùng trả về đúng đơn cũ.
- **Thanh toán**: chủ sân bấm "Đã nhận tiền", trả lại tiền sau hủy đơn đã trả, ba mốc 100% / 50% / 0% (R7). Lượt này chỉ hủy đơn chưa trả tiền.
- **Chủ sân**: từ chối đơn chờ duyệt (đồng ý thì đã đi một lần trên giao diện với SN01157: khách thấy mã QR ngay sau đó), ghi kết quả "đã đá / bùng", lịch điện thoại, chặn giờ, tạo giải. Các quyền tương ứng đã kiểm ở tầng HTTP (mục 6) nhưng luồng giao diện thì chưa đi.
- **Pass sân, ghép kèo, nhờ báo giá**: chỉ xem danh sách và chi tiết; không nhận pass, không vào kèo, không chọn báo giá vì đó là thao tác thật trên dữ liệu chung. Phần pass của G07 vì vậy chưa kiểm lại.
- **Admin**: mọi thao tác ghi lên đơn (hủy, ghi nhận tiền), tạo chủ sân (có thể gửi thư); ba màn admin ở 1920.
- **Thư**: thư "đã nhận tiền", thư "bị từ chối", thư cho chủ sân mới; `POST /api/auth/email/send` của tài khoản demo ở tầng HTTP (suy từ mã: cùng một dòng chặn với đổi email, và giao diện đã cho thấy bị từ chối).
- **Trần 300 lượt đăng nhập theo IP**: không thử vì cả nhóm đi chung một IP.
- **Tranh giờ với hơn hai phiên**: mới thử 6 lệnh cùng lúc từ 2 phiên.
- **Webhook SePay**: route không được gắn trên bản thử (404).
- **Dải "Giải đang đá" ở 1920** (một phần của G18).

## 15. Dữ liệu QA đã tạo trên bản thử

Tất cả nằm trên DB của bản thử và sẽ mất khi DB được khởi tạo lại.

| Thứ | Chi tiết | Trạng thái cuối |
|---|---|---|
| Tài khoản | "QA test GGO" (id 19), email đã xác nhận; bị khóa rồi mở khóa lúc 08:52:12–08:52:14; bị chặn đăng nhập 08:36:50–08:52 do phép thử 429 | Hoạt động |
| Đơn của tài khoản QA | SN01134 (ghi chú "QA test") | Đã hủy |
| Đơn của `khach1` qua giao diện | SN01131, SN01133, SN01135, SN01154 (ghi chú "QA test…") | Tự hết hạn |
| Đơn của `khach2` (tranh giờ qua giao diện) | SN01132 (ghi chú "QA test race") | Tự hết hạn |
| Đơn của `khach2`, `khach3` (tranh giờ, trường thừa, ép kiểu) | 12 đơn trong khoảng id 1136–1153, ghi chú "QA test" (id 1153 không có ghi chú, lý do hủy "QA test dọn") | Đã hủy |
| Đơn của `khach1` do e2e | SN01155, SN01156 | Đã hủy |
| Cài đặt sân id 2 | Tài khoản nhận tiền đổi 08:29:20, khôi phục 08:29:28; 3 lần lưu lại đúng giá trị cũ ở tầng HTTP | Như ban đầu |
| Tác dụng phụ | Thông báo sinh ra cho `chusan1`, `chusan2`; dòng nhật ký admin cho các đơn trên và cho lần khóa / mở khóa | |
| Giới hạn đăng nhập | Địa chỉ bịa `qa-429@example.invalid` bị chặn 15 phút từ 09:00:30 | Tự nhả |

Sau khi DB được khởi tạo lại lúc 12:50 (các dòng trên đã mất), lượt kiểm lại tạo thêm:

| Thứ | Chi tiết | Trạng thái cuối |
|---|---|---|
| Tài khoản | "QA test GGO" (id 419), email đã xác nhận | Hoạt động |
| Đơn của tài khoản QA | SN07355 (ghi chú "QA test") | Tự hết hạn 13:09 |
| Đơn của `khach1` qua giao diện | SN07357 (chờ duyệt), SN07358 (tự xác nhận), ghi chú "QA test…" | Tự hết hạn |
| Đơn của `khach2` qua API | id 7360, 7362, 7363, 7364 (ghi chú "QA test" hoặc 300 ký tự "x", lý do hủy "QA test dọn") | Đã hủy |
| Đơn của `khach1` do e2e | SN07359, SN07361, SN07365, SN07366 | Đã hủy |
| Cài đặt sân id 1 và 2 | Lưu lại đúng giá trị cũ nhiều lần; ô Giới thiệu của sân 2 sửa rồi trả về như cũ | Như ban đầu |
| Tác dụng phụ | Thông báo cho `chusan1`, `chusan2`, `khach1`, `khach2`; dòng nhật ký admin | |

Hộp thư dùng một lần chứa đúng 5 thư (mục 9 và mục 13). Mật khẩu admin, cookie phiên và link xác nhận không nằm trong báo cáo, script hay ảnh.

## 16. Sau khi mở web thật

Kiểm thẳng trên `https://ggo.srv1741374.hstgr.cloud` ngày 09/12/2026, 15:23–15:25, image `ggo-api:118f5d0` (đọc bằng `vps.sh status` lúc 15:25), DB khởi tạo lại lúc 15:19. Chỉ đọc: không đặt đơn, không đăng ký, không gửi thư, không chạy e2e. Lệnh ghi duy nhất là các lệnh phải bị từ chối (sửa sân kèm trường ngân hàng với đúng giá trị đang có; lệnh sai vai trên id không tồn tại). Script: `qa/be/prod-check.py`, kết quả 63 lệnh kiểm.

| Việc | Kết quả |
|---|---|
| Người dùng | 418 (1 admin, 2 chủ sân, 415 khách), không ai bị khóa |
| Đơn theo trạng thái | Tổng 7305: đã đá 5616, đã có sân 1089, chờ đồng ý 7, bùng 108, hủy 396, hết hạn 84, đang ghép kèo 3, từ chối 1, đã pass 1. Hôm nay: đã có sân 189, đã đá 36, chờ 1, hủy 3, hết hạn 0 |
| Đơn chờ đồng ý | `chusan1` 3, `chusan2` 4. Không đơn chờ nào đã qua giờ bắt đầu |
| `khach1` | 14 đơn, 4 sắp tới, trong đó đã trả SN01110 (21:00 hôm đó); 8 đơn đã đá |
| Chuông | `khach1` 5 chưa đọc, `chusan1` 5, `chusan2` 2. Cả ba danh sách mới nhất trước (B23) |
| B25 | Hết. Thông báo id 8 giờ là của `chusan1`, trỏ đơn 1098 của chính họ; id 6 là của `chusan2`, trỏ đơn 8 của chính họ. Rà toàn bộ thông báo có gắn đơn của hai chủ sân (9 và 1): không cái nào trỏ sai chủ |
| B01 | Đạt. `chusan2` sân 2 và `chusan1` sân 1: gửi lại ba trường ngân hàng, hoặc chỉ số tài khoản, đều 403 với câu giải thích; đọc lại không đổi. `bankLocked` là true ở cả 40 sân. `khach1` đổi email (giá trị không hợp lệ, không thể gửi thư): 403 |
| Phân quyền (chỉ lệnh bị từ chối) | Đạt. Chưa đăng nhập: 10 route kín 401; ghi không token 403. Khách vào route chủ sân và admin: 403; đọc đơn của khách khác: 404. Chủ sân đọc đơn và lịch sân của chủ kia: 403; lọc theo sân của chủ kia: 0 đơn; vào route admin và route khách: 403. Admin vào route chủ sân và khách: 403. Admin với mật khẩu mẫu: 401 |
| Header | HSTS `max-age=31536000; includeSubDomains`, `X-Frame-Options: DENY`, `nosniff`, CSP `script-src 'self'`, `Referrer-Policy: no-referrer`; không lộ `X-Powered-By`, `Server`. Cookie phiên `HttpOnly; Secure; SameSite=Lax`, hạn 7 ngày |
| Đường phải 404 | `/mock/users.json`, `/mock/venues.json`, `/styleguide`, `/styleguide.html`, `/.env`, `/.git/config`, `/package.json`, `/api/dev/*`, `/src/…`, `/docs/…`, `/qa/…`, `/e2e/…`: 404 cả 13 |
| Giao diện (agent-browser headless, một phiên, đã đóng) | Trang chủ, Tìm sân, Đăng nhập ở 390 và 1440: không tràn ngang, không ảnh vỡ. Trang đăng nhập có khối "Tài khoản demo dùng chung, mật khẩu Matkhau@123" với đúng hai nút Khách hàng, Chủ sân. `chusan2` (đăng nhập demo, chỉ xem, đã đăng xuất): màn Hôm nay ghi "4 việc cần làm · 8 giờ đá hôm nay", có thẻ chờ đồng ý kèm đồng hồ và nhãn uy tín. Ảnh `docs/qa/be/web-*.png` |

Ghi chú: `GET /api/auth/email` khi chưa đăng nhập trả 200 với `{"email":null,…}`. Script lần đầu mong 401 nên báo lệch; mã nguồn cho thấy đó là thiết kế (trả trạng thái rỗng, không lộ gì), script đã được sửa kỳ vọng.

Không kiểm ở lượt này: các luồng ghi (đặt, hủy, nhận tiền), thư (ggo-mail đã dừng), e2e. Kết quả là ảnh chụp lúc 15:23–15:25 ngày 09/12; số liệu sau đó thay đổi theo người dùng thật.
