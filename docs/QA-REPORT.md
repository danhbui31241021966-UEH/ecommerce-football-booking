# Báo cáo QA – GGO, bản dữ liệu mẫu (phụ lục)

Ngày kiểm: đêm 08/12/2026, 23:25 đến 00:30 giờ VN. Người kiểm: lane QA (một lead, hai người kiểm).

**Đây là báo cáo cho bản đang chạy bằng dữ liệu mẫu trong trình duyệt.** Web sẽ chuyển sang backend thật (MySQL); khi bản đó lên môi trường thử sẽ có một lượt QA đầy đủ và đó mới là báo cáo chính thức. Vì vậy lượt này chỉ giữ những lỗi **bản nào cũng gặp** (bố cục, chữ, nút, link, luồng, khổ màn, phân quyền phía giao diện) và không đào sâu phần tính toán nằm trong `js/api-mock.js`.

## 1. Trả lời ngắn

- Không tìm thấy lỗi mức **Chặn**: mọi luồng chính đi được tới cuối ở phần đã kiểm.
- Có **1 lỗi Nặng**: đồng hồ đếm ngược hạn chuyển khoản có thể hiện sai sau khi khách rời trang (G01).
- Có **6 lỗi Vừa** và **13 lỗi Nhẹ**.
- Bộ e2e có sẵn: cả 24 flow xanh ở hai khổ 390 và 1280 (riêng `f-phone` chỉ xanh khi chạy ban ngày, mục 7).
- Quét 38 trang ở ba khổ 390 / 1440 / 1920: không trang nào tràn ngang, không lỗi console, không ảnh vỡ.
- Phân quyền: người này không xem hay sửa được dữ liệu của người kia ở mọi trường hợp đã thử (mục 6). Phần chặn này hiện do bản mẫu làm, backend phải được kiểm lại.

## 2. Đã kiểm cái gì, ở đâu

| Hạng mục | Chi tiết |
|---|---|
| Bản được kiểm | VPS `https://ggo.srv1741374.hstgr.cloud`, trùng mã nhánh `main` (`6c07a0a`; đã so hash `js/api-mock.js`, `js/venue.js`, `css/app.css`). Các bước lặp nhiều chạy trên bản cục bộ cùng mã ở cổng 4100. |
| Nhánh màn rộng | `origin/dot7-man-rong` (`2a564a9`), chạy cục bộ. |
| Đặc tả | `docs/PRD.md` (luật R1–R18, mục 5 danh sách màn, mục 6 luồng chính). |
| Cách kiểm | Đi từng màn như người dùng (script Playwright trong 25 phút đầu, sau đó `agent-browser`), đọc mã nguồn để xác nhận cơ chế của lỗi, chạy bộ e2e có sẵn làm mốc. |
| Mail thật | Không gửi thư nào qua Gmail thật. Luồng xác nhận email kiểm trên bản cục bộ với service mail chế độ ghi file. Service trên VPS chỉ gọi `/mail-api/health` (trả `{"ok":true}`). |
| Khổ màn | 390 là chính; 1440 xem lại các màn; 1920 quét tự động và xem ảnh các màn chính. |

Mức độ dùng trong báo cáo:

- **Chặn**: luồng chính không đi tiếp được, sai tiền, lộ dữ liệu người khác.
- **Nặng**: sai luật PRD hoặc làm người dùng hiểu sai trạng thái hay tiền, có đường vòng.
- **Vừa**: đường lỗi khó dùng, thông báo sai.
- **Nhẹ**: chữ, căn lề, chi tiết trình bày.

## 3. Bảng luồng

### Khách hàng

| Màn / luồng (PRD) | Kết quả | Đã làm gì để kết luận | Lỗi liên quan |
|---|---|---|---|
| 1 Trang chủ, tìm theo giờ | Đạt | Mở ở 390/1440/1920; lúc gần nửa đêm ô tìm tự chọn "Mai" và cột "Mai còn trống" có giờ. | G18 (màn rộng) |
| 2 Danh sách sân, lọc, sắp xếp | Đạt, có lỗi | Lọc ngày/giờ/5-7/quận/giá/giờ chót, đối chiếu từng ô giờ với lịch: 0 lệch. Sắp xếp giá đúng. | G02, G03, G15 |
| 3 Chi tiết sân, lưới giờ | Đạt | Xem lưới ở 390 và 1440, đủ trạng thái ô; ngày ngoài cửa sổ 3 ngày trên URL tự về hôm nay. | G11 |
| Khách chưa đăng nhập bấm Đặt | Đạt | Chuyển sang đăng nhập có dòng "Đang đặt <sân> · <sân con> · ngày lúc 19:00"; đăng nhập xong về đúng ô giờ và mở hộp xác nhận. | |
| 4 Hộp xác nhận đặt | Đạt | Mốc hủy ghi giờ cụ thể, đúng 24h/12h; sân chờ duyệt có câu báo trước. Bấm "Đặt sân" hai lần liền chỉ tạo một đơn. | G14 |
| 5 Trang đơn, mã QR | Đạt, có lỗi | Mã QR hiện, 3 nút Sao chép chép đúng giá trị; quá 15 phút thì "Quá hạn", QR mất, ô giờ mở lại. | **G01**, G07, G08 |
| Sân chờ chủ sân đồng ý | Đạt | Trang đơn đếm ngược, chưa có QR; chủ sân bấm Đồng ý thì khách thấy QR. | G01 |
| Hủy và tiền trả lại (R7) | Đạt | Đơn chưa trả, đơn đã trả (hộp hỏi tài khoản nhận lại, báo lỗi ô trống và số tài khoản sai), ba mốc 100% / 50% / 0%; sau hủy hiện "Chờ trả lại tiền". 390 và 1440 cùng kết quả. | |
| Báo tôi khi trống (R9) | Đạt | Bấm ở ô đã đặt → câu báo vị trí → tab "Đang chờ giờ" có nút "Thôi không chờ". | |
| 6 Lịch đặt của tôi | Đạt | 5 tab có nội dung; trạng thái rỗng có lối đi tiếp. | G01 |
| 7 Thông báo | Lỗi | Mở danh sách, bấm từng dòng, bấm "Đánh dấu đã đọc tất cả". | G06, G12 |
| 8 Đăng nhập | Đạt | Bỏ trống, sai mật khẩu, tài khoản không có: cùng một câu báo, không lộ tài khoản có tồn tại hay không. | |
| 9 Đăng ký | Đạt | Bỏ trống từng ô, số điện thoại sai, email sai, email trùng (kể cả hoa/thường), số điện thoại trùng, mật khẩu ngắn, tên toàn dấu cách: đều báo đúng ô. | Câu hỏi H1 |
| 9a Tài khoản | Đạt phần đã kiểm | Hiện email, trạng thái, gửi lại mail. | Nghi vấn H3 |
| 9b Xác nhận email | Lỗi | Link đúng, link sai, link đúng mở ở trình duyệt chưa đăng nhập: đúng. Tải lại trang: sai. | G05 |
| Giỏ sân | Đạt (theo e2e) | Flow `b3-cart` xanh ở 390 và 1280; trang giỏ rỗng có lối "Tìm sân". Chưa đi tay sâu. | |
| 17, 18 Pass sân | Đạt | Danh sách → chi tiết → "Nhận sân này" → QR và đếm 15 phút; tải lại giữ đúng trạng thái. | G07, G13 |
| 19–21 Ghép kèo | Đạt | Danh sách → chi tiết → hộp "Vào kèo này?" → QR phần đội vào; ô "Đủ hai đội" ở lưới → màn Mở kèo → trang kèo. | G13 |
| 22–24 Nhờ báo giá | Đạt | Form bỏ trống báo "Vui lòng chọn quận."; chọn một báo giá → xác nhận trong trang → đơn mới ghi "Nguồn giá: Sân báo giá". | G13, G16 |
| Giải đấu (công khai) | Đạt | Danh sách, lọc quận, trang giải; nút "Nhắn chủ sân" là `tel:` đúng số của sân. Link nhóm Zalo của giải: lỗi đã biết, đang có người sửa, không kiểm lại. | |
| Trang với id không tồn tại | Đạt | 6 loại (lịch đặt, kèo, pass, báo giá, giải, sân) đều báo "Không tìm thấy…" kèm nút quay về. | |

### Chủ sân và admin

Xem mục 5.

### Dùng chung

| Hạng mục | Kết quả | Đã làm gì để kết luận |
|---|---|---|
| Khổ 390 / 1440 / 1920 | Đạt, có ghi chú | Quét 38 trang × 3 khổ × 4 vai trò trên VPS: 0 tràn ngang, 0 lỗi console (trừ trang 404 cố ý), 0 ảnh vỡ. Ghi chú: G10, G18. |
| Link ra ngoài | Đạt | Trên các trang đã quét chỉ có `tel:` và Google Maps (dạng tìm theo địa chỉ). Link nhóm Zalo của giải: đã biết. |
| Phân quyền | Đạt, có lỗi trình bày | Mục 6. Lỗi G04. |
| Bộ e2e có sẵn | 24 flow xanh ở hai khổ | Mục 7. |

## 4. Danh sách lỗi

Ảnh nằm trong `docs/qa/anh/`. Script tái hiện nằm trong `qa/`.

### G01 – Đồng hồ đếm ngược không theo giờ thật · **Nặng**

- **Tái hiện:** đăng nhập khách → đặt một giờ ở sân xác nhận ngay → ở trang đơn thấy "Chuyển khoản trước HH:mm (còn 14:5x)" → rời trang 20 phút theo kiểu trình duyệt bị treo (điện thoại chuyển sang app ngân hàng) → quay lại. Chạy lại được bằng `node qa/khach/dongho-ngu.mjs` và `qa/khach/dongho-ngu2.mjs`.
- **Mong đợi (R3, R8):** quá hạn thì trang ghi "Quá hạn", không còn mã QR.
- **Thực tế:** trang vẫn ghi "còn 14:55" và vẫn hiện mã QR dù đã quá hạn 5 phút. Khách có thể chuyển tiền cho một đơn đã hết hạn.
- **Nguyên nhân đã đọc trong mã:** `js/ui/page.js:33` hàm `countdown` tự trừ 1 mỗi giây, không so với giờ hết hạn. Hàm này dùng ở 7 chỗ: hạn chuyển khoản và chờ chủ sân (trang đơn), Lịch đặt của tôi, pass, kèo, báo giá, giữ lượt ở trang sân. Đã thấy sai ở trang đơn, đơn chờ chủ sân đồng ý và Lịch đặt của tôi.
- **Giới hạn bằng chứng:** tái hiện hai lần bằng đồng hồ giả lập của Playwright; chưa thử trên điện thoại thật.
- **Ảnh:** `qa/anh/khach/dh-ngu-20p.png`, `qa/anh/khach/dh-ngu-ds.png`.

![Đồng hồ vẫn ghi còn 14:55 sau 20 phút](qa/anh/khach/dh-ngu-20p.png)

### G02 – Trang Tìm sân lúc khuya toàn "Không còn giờ phù hợp" · Vừa

- **Tái hiện:** mở `/products` sau khoảng 22:00 (đã thấy trên VPS lúc 23:35).
- **Mong đợi:** như trang chủ (màn 1), tự chuyển sang ngày mai hoặc gợi ý xem ngày mai.
- **Thực tế:** trang mặc định "Hôm nay", tiêu đề "Không sân nào còn giờ trống", liệt kê 40 thẻ sân đều ghi "Không còn giờ phù hợp".
- **Ảnh:** `qa/anh/lead/timsan-khuya-1920.png`, `qa/anh/khach/ds-mac-dinh.png`.

### G03 – Tìm tên sân gõ không dấu không ra · Vừa

- **Tái hiện:** `/products`, ô "Tìm theo tên sân", gõ `ty do` hoặc `thanh phat`.
- **Mong đợi:** ra sân Tý Đô, Thành Phát.
- **Thực tế:** 0 sân. Gõ có dấu (`Tý Đô`) thì ra.
- **Ghi chú:** phần tìm hiện nằm trong bản mẫu; cần ghi thành yêu cầu cho backend.
- **Ảnh:** `qa/anh/khach/ds-tim-zzzz.png`.

### G04 – Người không phải admin mở trang admin vẫn thấy khung quản trị · Vừa

- **Tái hiện:** chưa đăng nhập (hoặc đăng nhập khách, chủ sân) → mở `/admin`, `/admin-bookings`, `/admin-logs`.
- **Mong đợi:** như khu chủ sân ("Màn này dành cho chủ sân" kèm lối đăng nhập) hoặc như trang khách (chuyển về đăng nhập).
- **Thực tế:** hiện nguyên tiêu đề "Quản trị hệ thống", ô tìm, nút "+ Tạo chủ sân", kèm dòng đỏ "Vui lòng đăng nhập" hoặc "Bạn không có quyền thực hiện thao tác này". **Không lộ dữ liệu.**
- **Ảnh:** `qa/anh/lead/khach-mo-admin.png`, `qa/anh/lead/khachhang-mo-admin-lichdat.png`.

![Khách chưa đăng nhập mở trang admin](qa/anh/lead/khach-mo-admin.png)

### G05 – Tải lại trang xác nhận email thành "Liên kết không hợp lệ" · Vừa

- **Tái hiện:** mở link trong mail xác nhận → trang "Xác nhận email của bạn" → bấm tải lại (F5) trước khi bấm nút.
- **Mong đợi (màn 9b):** vẫn xác nhận được, hoặc có câu chỉ cách làm tiếp.
- **Thực tế:** "Liên kết không hợp lệ". Link trong mail thật ra vẫn dùng được nếu bấm lại. Lý do: `js/verify-email.js` xóa mã khỏi thanh địa chỉ ngay khi mở (có chủ ý, để mã không nằm lại trên URL).
- **Gợi ý:** đổi câu thành "Hãy mở lại liên kết trong mail".
- **Tái hiện bằng script:** `qa/khach/email.mjs`.

### G06 – Thông báo: bấm một dòng không đánh dấu đã đọc · Vừa

- **Tái hiện:** đăng nhập khách → `/notifications` → bấm một thông báo chưa đọc → quay lại.
- **Mong đợi (màn 7):** "đánh dấu đã đọc, bấm để mở trang liên quan".
- **Thực tế:** trang liên quan mở đúng nhưng thông báo vẫn "Mới", số trên chuông không giảm; chỉ có nút "Đánh dấu đã đọc tất cả". Thông báo không có trang liên quan (ví dụ lượt chờ hết hạn) bấm vào chỉ tải lại chính trang thông báo.
- **Ảnh:** `qa/anh/khach/tb-390.png`, `qa/anh/khach/tb-back.png`.

### G07 – Bấm Back thấy dữ liệu cũ, hộp xác nhận mở lại với nút bị khóa · Vừa

- **Tái hiện:** đăng nhập khách → trang một sân → chọn giờ → Đặt → "Đặt sân" → ở trang đơn bấm Back của trình duyệt.
- **Mong đợi:** trang sân cho thấy giờ đó đã là của mình.
- **Thực tế:** trang sân hiện lại như trước khi đặt: ô vẫn "Trống" và đang chọn, hộp "Xác nhận đặt sân" mở lại, nút "Đặt sân" bị khóa; chỉ thoát bằng "Để sau". Tải lại trang mới đúng. Tương tự: nhận pass xong bấm Back thì danh sách vẫn còn pass vừa nhận. Không tạo đơn trùng.
- **Giới hạn bằng chứng:** hai lần ở bản cục bộ, khổ 390; chưa chụp trên VPS (cùng mã).
- **Ảnh:** `qa/anh/khach/dat-hop-cu-sau-back.png`, `qa/anh/khach/pass-back.png`.

### Lỗi Nhẹ

| Mã | Lỗi | Ở đâu | Ảnh / căn cứ |
|---|---|---|---|
| G08 | Dòng "Số tiền" trong khung mã QR hiện số thô `450000`, chỗ khác `450.000đ`. | Trang đơn | `js/ui/page.js:108`; `qa/anh/khach/tt-trang-don-390.png` |
| G09 | Một đơn hiện hai nhãn trùng ý ("Đang giữ sân · chuyển khoản trước 23:39" hai lần) cạnh "Chưa nhận tiền"; lịch điện thoại ghi "Đã có sân · chưa chuyển khoản". PRD mục 5: khu chủ sân thống nhất "Chưa nhận tiền / Đã nhận tiền". | Chủ sân, màn Hôm nay | `qa/anh/lead/homnay-nhan-trung-1920.png` |
| G10 | Lưới Lịch sân là khung cuộn nằm trong trang (cao 776px trên màn 1080, nội dung 1004px): mở ra chỉ thấy 06–18h, giờ 19–22h phải cuộn bên trong khung. Có ở 390, 1440, 1920 và cả nhánh màn rộng. | Chủ sân, Lịch sân | `qa/anh/lead/lichsan-cuon-long-1920.png` |
| G11 | Link tới một giờ đã qua (`…&slot=06:00&book=1`) không mở hộp xác nhận và không nói vì sao. | Chi tiết sân | `qa/anh/khach/vps-gio-qua-url.png` (VPS) |
| G12 | Thông báo mẫu còn từ cũ: "Booking bị từ chối…", "Slot 20:00…" (PRD mục 5 đã đổi thành "Lịch đặt", "giờ"). Cần rà chuỗi thông báo backend sinh ra. | Thông báo | `qa/anh/chusan/notifications-old-term-390.png` |
| G13 | Đường dẫn đầu trang ghi mã nội bộ: "Pass sân / #2", "Ghép kèo / #1", "Tôi đã nhờ báo giá / #2". | Chi tiết pass, kèo, báo giá | `js/transfer.js:56`, `js/match.js:135`, `js/request.js:51`; `qa/anh/khach/pass-nhan-1440.png` |
| G14 | Hộp xác nhận nói "Nếu hủy ngay bây giờ: trả lại 50%/0%" còn trang đơn nói "Hủy miễn phí: bạn chưa chuyển khoản nên không mất tiền". Dễ hiểu nhầm là mất tiền. | Hộp xác nhận đặt | `qa/anh/khach/dat-hop-xn-19.png`, `qa/anh/khach/duyet-hop-390.png` |
| G15 | Vùng bấm nhỏ ở 390: tên sân trên thẻ cao 24px, đường dẫn đầu trang 14px, "Giới thiệu GGO" ở chân trang 14px. | Nhiều trang | `qa/khach/quet.mjs` |
| G16 | Sau câu "Giá này có hiệu lực đến 17:00 10/12." địa chỉ sân viết dính liền, không có dấu ngăn. | Chi tiết báo giá | `qa/anh/khach/bg-ct-390.png` |
| G17 | `/owner-bookings?id=<đơn của sân người khác>` lặng lẽ hiện danh sách sân mình, không báo "không tìm thấy". `/products` bị đổi thành `/products.html?date=…` trên thanh địa chỉ. | Chủ sân; Tìm sân | `qa/lead/authz2.mjs`, `qa/lead/sweep.mjs` |
| G18 | Màn 1920 trên `main`: khối đầu trang chủ lệch lưới so với thanh trên, dải "Giải đang đá" hở cột thứ ba, cột nội dung hẹp. **Nhánh `dot7-man-rong` đã sửa** (mục 8). | Trang chủ | `qa/anh/lead/trangchu-main-1920.png` so với `trangchu-dot7-1920.png` |
| G19 | Ô lọc "Thao tác" liệt kê mã nội bộ (`paid`, `cancel`, `phone_create`, `offer_accept`, `match_result`…) trong khi từng dòng nhật ký thì ghi tiếng Việt. Lọc vẫn chạy đúng. | Admin, Nhật ký | `js/admin/logs.js:11` (dùng mã làm chữ hiển thị dù đã có bảng `actionLabel`); `qa/anh/chusan/admin-logs-filter-paid.png` |
| G20 | Dải chip lọc trạng thái là dải cuộn ngang bị ẩn thanh cuộn: ở 1440 chip cuối "Đã pass" bị cắt nửa chừng, ở 390 "Đã có sân" bị cắt, không có dấu hiệu cho biết còn chip phía sau; người dùng chuột khó kéo tới. | Chủ sân, Lịch sân (danh sách) | `css/app.css:729` (`overflow-x: auto; scrollbar-width: none`); `qa/anh/chusan/owner-owner-bookings-1440.png` |

### Câu hỏi cho người quyết (chưa tính là lỗi)

- **H1.** Đăng ký thành công và mail đã gửi: người dùng về thẳng trang chủ, không có câu "đã gửi mail xác nhận tới …". Chỉ khi gửi lỗi mới có câu báo.
- **H2.** Khách chuyển khoản "sai nội dung": phía khách không thấy gì khác, chưa biết phải làm gì tiếp.
- **H3 (nghi vấn, chưa kiểm được).** Trang Tài khoản có thể không tự chuyển sang "Email đã xác nhận" nếu trước đó đã bấm "Gửi lại" rồi mới bấm link của mail cũ ở trình duyệt khác. Chưa chạy được vì bản cục bộ đang chặn gửi mail do thử nhiều.

### Đã có quyết định trong lúc kiểm

- Tài khoản nhận tiền trong dữ liệu mẫu: 3 sân dùng tài khoản thật của nhóm, các sân còn lại dùng số bịa; mã QR là VietQR thật và web công khai. Đã quyết: đổi mọi sân mẫu về tài khoản thật của nhóm, bỏ số bịa.
- Bản backend không có nút "Tôi đã chuyển khoản (mô phỏng)": chủ sân bấm tay "Đã nhận tiền", đúng PRD.

## 5. Chủ sân và admin

Khổ 390 là chính, 1440 xem lại bố cục. Phần bấm nút làm trên bản cục bộ cùng mã; màn Hôm nay làm cả trên VPS. Ảnh trong `docs/qa/anh/chusan/`.

| Màn / việc (PRD) | Kết quả | Đã làm gì để kết luận | Lỗi liên quan |
|---|---|---|---|
| 10 Hôm nay | Đạt, có lỗi nhẹ | Mở ở 390/1440/1920: dòng tóm tắt, "Việc cần làm ngay" (đơn chờ đồng ý có đếm ngược và uy tín, khoản chờ trả lại), "Giờ đá hôm nay" và "ngày mai". Bấm Đồng ý → hộp xác nhận → thẻ giảm từ 2 còn 1, câu "Đã đồng ý, khách đã được báo" (VPS và cục bộ). | G09 |
| Từ chối đơn (R3) | Đạt | Bỏ trống lý do → "Vui lòng nhập lý do."; nhập lý do → "Đã từ chối lịch đặt"; đăng nhập khách của đơn đó: thông báo và trang đơn ghi "Chủ sân từ chối" kèm lý do. | |
| 12 Lịch sân (lưới) | Đạt, có lỗi nhẹ | Mở ở ba khổ; tab sân ở 390, các sân cạnh nhau từ 1440; ô ghi tên khách, "Đặt qua điện thoại", "Giải: <tên giải>". Chặn giờ (có lý do) rồi Bỏ chặn: cả hai có câu báo. Đổi sang ngày mai: lưới đổi theo (49 trống, 2 chặn). | G10 |
| Lịch khách gọi điện (R16) | Đạt | "+ Thêm lịch đặt": tên trống → "Vui lòng nhập tên khách."; giá −1 → "Giá phải là số tiền từ 0đ"; gõ chữ vào ô giá thì ô không nhận, để trống thì lấy giá mặc định. Sửa tên rồi Lưu → "Đã lưu thông tin lịch đặt". Hủy → thẻ mất, câu "Đã hủy lịch đặt. Nếu khách đã chuyển khoản, bạn cần chuyển lại tiền". | |
| 13 Lịch sân (danh sách) | Đạt, có lỗi nhẹ | Lọc "Đã đá" ra 2, "Bùng sân" ra 3, lọc ngày 09/12 ra 7 lịch. | G17, G20 |
| Hủy đơn đã nhận tiền, "Đã chuyển lại" (R7) | Đạt | Hộp hủy ghi trả lại 100% = 550.000đ → đơn thành "Chờ trả lại tiền 550.000đ" → chủ sân bấm ghi nhận đã chuyển lại → thẻ đổi trạng thái. Đây là ghi nhận trên web, không phải chuyển tiền thật. | |
| Đã đá / Bùng sân (R10) | Đạt | "Đã đá" làm tăng số đã đá; "Bùng sân" hỏi xác nhận, cảnh báo không hoàn tác, bấm xong số bùng tăng. | |
| 13b, 13c Giải đấu | Đạt phần đã kiểm | Tạo giải mới → sang bản nháp 0/4 đội; mở một giải đã kết thúc xem các tab và lịch thi đấu. Flow e2e `f-league` xanh. | |
| 11 Cài đặt sân | Đạt phần đã kiểm | Bấm Lưu ở cả 6 nhóm: đều có câu "Đã lưu…". Giá âm → "Nhập giá hợp lệ". **Chưa kiểm** đổi giá rồi phía khách thấy giá mới. | |
| Khách nhờ báo giá (chủ sân) | Đạt phần hiển thị | Mở màn có tin của khách, thấy nút "Gửi báo giá" và hạn; chưa bấm gửi. Flow e2e `f-request` xanh. | |
| Thông báo (chủ sân) | Đạt, có lỗi nhẹ | Mở ở 390/1440, không chữ đè. | G12 |
| 14 Admin – Tài khoản | Đạt | Tạo một chủ sân mới → đăng nhập được; khóa → đăng nhập bị từ chối với câu "Tài khoản đã bị khóa…"; mở khóa → đăng nhập lại được. **Chưa kiểm** khóa khi người đó đang đăng nhập sẵn. | G04 |
| 15 Admin – Lịch đặt | Đạt | Tìm theo mã ra đúng một lịch; ghi nhận tiền 450.000đ → "Đã chuyển khoản"; hủy: bỏ trống lý do → "Vui lòng nhập lý do hủy."; nhập lý do → "Đã hủy". | |
| 16 Admin – Nhật ký | Đạt, có lỗi nhẹ | Sau hai thao tác trên, nhật ký có đúng dòng kèm người làm; lọc theo thao tác ra đúng dòng. | G19 |

## 6. Phân quyền

Chạy trên VPS bằng `qa/lead/authz.mjs` và `qa/lead/authz2.mjs`.

| Ai | Thử làm gì | Kết quả |
|---|---|---|
| Chưa đăng nhập | Mở Lịch đặt của tôi, Thông báo, Tài khoản, Nhờ báo giá, Mở kèo, một lịch đặt | Chuyển về `/login?next=…`. Đạt. |
| Chưa đăng nhập, khách, admin | Mở 6 trang chủ sân | "Màn này dành cho chủ sân" kèm lối đăng nhập. Đạt. |
| Chưa đăng nhập, khách, chủ sân | Mở 3 trang admin | Không có dữ liệu, nhưng vẫn hiện khung quản trị: lỗi G04. |
| Khách B | Mở lịch đặt và tin nhờ báo giá của khách A | "Không tìm thấy". Hủy hộ: bị từ chối. Đạt. |
| Khách | Gọi chức năng của chủ sân, admin | Bị từ chối ("Bạn không có quyền…"). Đạt. |
| Chủ sân B | Đồng ý đơn, ghi nhận tiền, sửa sân, xem lịch, mở giải của sân chủ sân A | Bị từ chối, giao diện ghi "không thuộc sân của bạn". Đạt. |
| Chủ sân B | Khóa tài khoản khách (chức năng admin) | Bị từ chối. Đạt. |
| Chủ sân, admin | Mở Lịch đặt của tôi, Nhờ báo giá | "Trang này dành cho tài khoản khách". Đạt. |

Ảnh: `qa/anh/lead/khach2-mo-don-khach1.png`, `qa/anh/lead/chusan2-mo-giai-san1.png`.

**Lưu ý:** mọi lần "bị từ chối" ở trên là do bản mẫu trong trình duyệt trả về. Khi lên backend, phải chạy lại đúng bảng này vì lúc đó server mới là nơi chặn thật.

## 7. Bộ e2e có sẵn

Chạy trên bản cục bộ cùng mã `main`, tuần tự.

| Lượt | Trình duyệt | Chạy gì | Kết quả |
|---|---|---|---|
| 1 (23:27–23:48) | Google Chrome qua Playwright | 24 flow ở 390, 18 flow ở 1280 (dừng giữa chừng khi đổi cách chạy trình duyệt) | 41/42 lượt xanh; 505 bước đạt, 2 bước đỏ |
| 2 (00:22–00:27) | Chromium headless shell 1255 đi kèm Playwright | 6 flow còn thiếu ở 1280: `f-guest-journey`, `f-register-errors`, `f-pay-mobile`, `f-owner-night`, `f-admin-ux`, `f-email` | 6/6 xanh; 42 bước đạt |
| 3 (00:27) | Chromium headless shell 1255 | `f-phone` ở 390 và 1280 với giờ giả lập 10:00 (`FAKE_HM=10:00`) | 2/2 xanh; 16 bước đạt |

- Hai bước đỏ ở lượt 1 là cùng một bước của `f-phone` (bước 1, cả hai khổ): "ngày mặc định ≠ hôm nay". Lúc gần nửa đêm, khi lịch hôm nay đã hết giờ thì form "+ Thêm lịch đặt" mặc định sang ngày mai, còn bài kiểm đòi hôm nay. Lượt 3 chạy lại ở 10:00 giả lập thì xanh. Kết luận: **bài kiểm phụ thuộc giờ chạy, không phải lỗi sản phẩm**; nên sửa bài kiểm để chạy được lúc khuya.
- Tổng: cả 24 flow có kết quả xanh ở cả hai khổ.

## 8. Nhánh màn rộng `dot7-man-rong`

Quét cùng 38 trang ở 1440 / 1920 / 390 trên `2a564a9`:

- 0 tràn ngang, 0 lỗi console.
- Trang chủ 1920: khối đầu trang thẳng lưới với thanh trên, có thẻ sân thứ tư, dải "Giải đang đá" không còn hở cột (so ảnh ở G18).
- Ở 390, mọi trang cao đúng bằng `main`: không thấy thay đổi ngoài ý muốn trên điện thoại.
- Còn lại: G10 (lưới Lịch sân cuộn lồng) vẫn có; trang đăng nhập 1920 thanh trên thụt 77px còn chân trang thụt 204px (nhẹ, có thể cố ý).

## 9. Khác biệt giữa bản mẫu và backend đã thấy

Để lượt QA trên backend biết chỗ cần soi.

1. **Email:** PRD mục 3 ghi chế độ thật chưa có xác nhận email và ba loại mail thông báo; trang Tài khoản bị ẩn. Luồng "email xác nhận đăng ký" đang chạy ở bản mẫu sẽ không còn.
2. **Công cụ demo:** ba nút đăng nhập nhanh, nút "Tôi đã chuyển khoản (mô phỏng)", "Thử chuyển sai", mục Demo (tua đồng hồ, đặt lại dữ liệu), nút tròn Demo ở góc trái chỉ có ở bản mẫu.
3. **Hai người cùng lúc:** ở bản mẫu mỗi trình duyệt một kho dữ liệu riêng nên chưa bao giờ thử được hai khách tranh một giờ. Backend sẽ trả lỗi "vừa có người đặt" thật; hộp đặt sân cần được thử chỗ này.
4. **Lỗi mạng:** bản mẫu không có trễ mạng, hết phiên đăng nhập, quá tần suất, lỗi server, mất mạng. Các câu báo lỗi chung của giao diện gần như chưa từng được chạy.
5. **Hết hạn:** bản mẫu chỉ xử lý hết hạn khi có một lệnh gọi; backend có đồng hồ riêng.
6. **Dữ liệu ban đầu:** backend khởi đầu rỗng, các trạng thái rỗng sẽ lộ ra nhiều hơn. Chuỗi thông báo cũ "Booking…", "Slot…" đang nằm trong dữ liệu mẫu.
7. **Chân trang** ghi "Bản demo: dữ liệu mẫu, lưu trên trình duyệt này": sai khi lên backend.
8. **Tài khoản demo:** nút "Chủ sân" ở trang đăng nhập là `chusan2`, còn công cụ Demo vào vai chủ sân là `chusan1` (hai người, hai bộ sân).
9. **Tài liệu:** `docs/TASKS.md` ghi giải đấu "chỉ FE/mock, chưa làm BE" nhưng `src/routes` đã có `leagues.js`, `owner-leagues.js`.
10. **Tìm tên không dấu (G03) và toàn bộ phần chặn quyền (mục 6)** hiện là hành vi của bản mẫu.

## 10. Chưa kiểm

- Khu chủ sân: đổi một cài đặt (giá, chế độ nhận đặt, tài khoản nhận tiền, tắt sân con) rồi xem phía khách có đổi theo; ô tìm và việc giữ bộ lọc khi tải lại ở danh sách; đổi tab Sân 1 / Sân 2 ở 390; gửi báo giá; khóa tài khoản khi người đó đang đăng nhập sẵn.
- Trên VPS, khu chủ sân và admin mới kiểm màn Hôm nay và lượt quét mở trang; các lần bấm nút còn lại làm trên bản cục bộ cùng mã.
- Mail thật qua VPS: không gửi. Link xác nhận hết hạn sau 24 giờ: không tua được.
- H3 (trang Tài khoản sau khi xác nhận ở trình duyệt khác).
- Back / tải lại giữa chừng ở Ghép kèo và Nhờ báo giá.
- Bàn phím (Tab, tiêu điểm trong hộp thoại) ngoài việc phím Esc đóng được hộp.
- Điện thoại thật (G01 mới thử bằng đồng hồ giả lập).
- Các luật tính toán của bản mẫu (thứ tự hàng chờ, đếm uy tín, khớp mã ngân hàng): cố ý không đào vì sắp thay bằng backend; bộ e2e có sẵn phủ đường thuận.
