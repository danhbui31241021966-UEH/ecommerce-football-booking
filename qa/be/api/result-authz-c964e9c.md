# Kết quả phân quyền HTTP (2026-12-09T03:28:07.448Z)

Base: http://127.0.0.1:3041

| ai | làm gì | mong đợi | mã | đạt | thân (rút gọn) |
|---|---|---|---|---|---|
| customer | GET /api/bookings/mine vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":10,"code":"SN00010","venueId":1,"venueName":"Sân bóng Thành Phát","courtId":2,"courtName":"Sân 2","fiel |
| owner | GET /api/bookings/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/bookings/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/bookings/mine chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/bookings/reliability vai đúng, id không tồn tại | allow | 200 | đạt | {"noShows":0,"lateCancels":0,"completed":1,"violations":0,"windowDays":60,"maxViolations":2,"restricted":false |
| owner | GET /api/bookings/reliability sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/bookings/reliability sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/bookings/reliability chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/bookings/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| owner | GET /api/bookings/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | GET /api/bookings/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| anon | GET /api/bookings/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/bookings vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Thiếu sân cần đặt"} |
| owner | POST /api/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/bookings chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/bookings/99999999/cancel vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| owner | POST /api/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/bookings/99999999/cancel chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/bookings/99999999/refund-bank vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| owner | PUT /api/bookings/99999999/refund-bank sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | PUT /api/bookings/99999999/refund-bank sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/bookings/99999999/refund-bank chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/bookings/99999999/transfer vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| owner | POST /api/bookings/99999999/transfer sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/bookings/99999999/transfer sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/bookings/99999999/transfer chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/waitlist vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Thiếu sân cần chờ"} |
| owner | POST /api/waitlist sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/waitlist sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/waitlist chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/waitlist/mine vai đúng, id không tồn tại | allow | 200 | đạt | [] |
| owner | GET /api/waitlist/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/waitlist/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/waitlist/mine chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/waitlist/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lượt chờ"} |
| owner | DELETE /api/waitlist/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | DELETE /api/waitlist/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/waitlist/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/notifications vai đúng, id không tồn tại | allow | 200 | đạt | {"unread":14,"items":[{"id":1108,"bookingId":1132,"message":"Lịch đặt SN01132 đã hết hạn giữ chỗ vì chưa nhận  |
| owner | GET /api/notifications vai đúng, id không tồn tại | allow | 200 | đạt | {"unread":200,"items":[{"id":1124,"bookingId":1157,"message":"Khách Lê Minh Khách đã hủy lịch đặt SN01157.","l |
| admin | GET /api/notifications vai đúng, id không tồn tại | allow | 200 | đạt | {"unread":0,"items":[]} |
| anon | GET /api/notifications chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/notifications/99999999/read vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy thông báo"} |
| owner | POST /api/notifications/99999999/read vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy thông báo"} |
| admin | POST /api/notifications/99999999/read vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy thông báo"} |
| anon | POST /api/notifications/99999999/read chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/matches vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Thiếu sân cần mở kèo"} |
| owner | POST /api/matches sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/matches sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/matches chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/matches/mine vai đúng, id không tồn tại | allow | 200 | đạt | [] |
| owner | GET /api/matches/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/matches/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/matches/mine chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/matches/99999999/join vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| owner | POST /api/matches/99999999/join sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/matches/99999999/join sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/matches/99999999/join chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/matches/99999999/result vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| owner | POST /api/matches/99999999/result sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/matches/99999999/result sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/matches/99999999/result chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/matches/99999999/bank vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Chọn ngân hàng"} |
| owner | PUT /api/matches/99999999/bank sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | PUT /api/matches/99999999/bank sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/matches/99999999/bank chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/matches/99999999/topup-received vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| owner | POST /api/matches/99999999/topup-received sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/matches/99999999/topup-received sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/matches/99999999/topup-received chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/matches/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| owner | DELETE /api/matches/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | DELETE /api/matches/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/matches/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/requests vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Chưa có sân nào ở quận này"} |
| owner | POST /api/requests sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/requests sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/requests chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/requests/mine vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":4,"status":"open","district":"Gò Vấp","date":"2026-12-10","from":"19:00","to":"21:00","fieldType":"5"," |
| owner | GET /api/requests/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/requests/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/requests/mine chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/requests/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| owner | GET /api/requests/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/requests/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/requests/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/requests/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| owner | DELETE /api/requests/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | DELETE /api/requests/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/requests/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/requests/99999999/accept vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| owner | POST /api/requests/99999999/accept sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/requests/99999999/accept sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/requests/99999999/accept chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/transfers/mine vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":2,"status":"open","askPrice":336000,"originalPrice":480000,"discountPercent":30,"venueId":5,"venueName" |
| owner | GET /api/transfers/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/transfers/mine sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/transfers/mine chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/transfers/99999999/claim vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân pass này"} |
| owner | POST /api/transfers/99999999/claim sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/transfers/99999999/claim sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/transfers/99999999/claim chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/transfers/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân pass này"} |
| owner | DELETE /api/transfers/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | DELETE /api/transfers/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/transfers/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/transfers sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/transfers vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":4,"status":"completed","askPrice":238000,"originalPrice":280000,"discountPercent":15,"venueId":4,"venue |
| admin | GET /api/owner/transfers sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/transfers chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/transfers/99999999/confirm sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/transfers/99999999/confirm vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân pass này"} |
| admin | POST /api/owner/transfers/99999999/confirm sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/transfers/99999999/confirm chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/transfers/99999999/reject sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/transfers/99999999/reject vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Vui lòng nhập lý do từ chối đội nhận"} |
| admin | POST /api/owner/transfers/99999999/reject sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/transfers/99999999/reject chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/bookings vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":870,"code":"SN00870","venueId":34,"venueName":"Sân bóng đá mini Vạn Nguyên","courtId":73,"courtName":"S |
| admin | GET /api/owner/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/bookings chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân"} |
| admin | POST /api/owner/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/bookings/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/bookings/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | PUT /api/owner/bookings/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/bookings/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/approve sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/approve vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | POST /api/owner/bookings/99999999/approve sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/approve chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/reject sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/reject vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | POST /api/owner/bookings/99999999/reject sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/reject chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/cancel vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | POST /api/owner/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/cancel chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/paid sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/paid vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | POST /api/owner/bookings/99999999/paid sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/paid chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/refund vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| admin | POST /api/owner/bookings/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/refund chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bookings/99999999/attendance sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bookings/99999999/attendance vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Kết quả phải là completed hoặc no_show"} |
| admin | POST /api/owner/bookings/99999999/attendance sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bookings/99999999/attendance chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/venues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/venues vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":2,"name":"Sân cỏ nhân tạo Hoàng Gia","district":"Bình Thạnh","address":"88 Điện Biên Phủ, P. 15, Bình T |
| admin | GET /api/owner/venues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/venues chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/venues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/venues vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Thông tin sân không hợp lệ"} |
| admin | POST /api/owner/venues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/venues chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/venues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/venues/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân"} |
| admin | PUT /api/owner/venues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/venues/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/venues/99999999/courts sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/venues/99999999/courts vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân"} |
| admin | POST /api/owner/venues/99999999/courts sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/venues/99999999/courts chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/courts/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/courts/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân con"} |
| admin | PUT /api/owner/courts/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/courts/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/venues/99999999/schedule?date=2026-12-10 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/venues/99999999/schedule?date=2026-12-10 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân"} |
| admin | GET /api/owner/venues/99999999/schedule?date=2026-12-10 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/venues/99999999/schedule?date=2026-12-10 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/blocks sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/blocks vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Thời gian chặn không hợp lệ"} |
| admin | POST /api/owner/blocks sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/blocks chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/owner/blocks/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | DELETE /api/owner/blocks/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch chặn"} |
| admin | DELETE /api/owner/blocks/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/owner/blocks/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/matches sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/matches vai đúng, id không tồn tại | allow | 200 | đạt | [] |
| admin | GET /api/owner/matches sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/matches chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/matches/99999999/confirm-part sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/matches/99999999/confirm-part vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"part phải là host hoặc guest"} |
| admin | POST /api/owner/matches/99999999/confirm-part sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/matches/99999999/confirm-part chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/matches/99999999/reject-guest sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/matches/99999999/reject-guest vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Vui lòng nhập lý do từ chối đội vào kèo"} |
| admin | POST /api/owner/matches/99999999/reject-guest sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/matches/99999999/reject-guest chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/matches/99999999/result sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/matches/99999999/result vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| admin | POST /api/owner/matches/99999999/result sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/matches/99999999/result chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/matches/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/matches/99999999/cancel vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Vui lòng nhập lý do hủy kèo"} |
| admin | POST /api/owner/matches/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/matches/99999999/cancel chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/matches/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/matches/99999999/refund vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| admin | POST /api/owner/matches/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/matches/99999999/refund chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/requests sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/requests vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":4,"status":"open","district":"Gò Vấp","date":"2026-12-10","from":"19:00","to":"21:00","fieldType":"5"," |
| admin | GET /api/owner/requests sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/requests chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/requests/99999999/offers sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/requests/99999999/offers vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| admin | POST /api/owner/requests/99999999/offers sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/requests/99999999/offers chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/owner/offers/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | DELETE /api/owner/offers/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy báo giá"} |
| admin | DELETE /api/owner/offers/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/owner/offers/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/leagues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/leagues vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":2,"venueId":6,"name":"Giải Gò Vấp Star mùa đông","fieldType":"5","teamCount":4,"teams":4,"status":"publ |
| admin | GET /api/owner/leagues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/leagues chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy sân"} |
| admin | POST /api/owner/leagues sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/leagues/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | GET /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/leagues/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/leagues/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | PUT /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/leagues/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | DELETE /api/owner/leagues/99999999 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | DELETE /api/owner/leagues/99999999 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/owner/leagues/99999999 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/teams sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/teams vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/teams sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/teams chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/leagues/99999999/teams/1 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/leagues/99999999/teams/1 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | PUT /api/owner/leagues/99999999/teams/1 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/leagues/99999999/teams/1 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | DELETE /api/owner/leagues/99999999/teams/1 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | DELETE /api/owner/leagues/99999999/teams/1 vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | DELETE /api/owner/leagues/99999999/teams/1 sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | DELETE /api/owner/leagues/99999999/teams/1 chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/teams/1/withdraw sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/teams/1/withdraw vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/teams/1/withdraw sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/teams/1/withdraw chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/fixtures sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/fixtures vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/fixtures sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/fixtures chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | PUT /api/owner/leagues/99999999/plan sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | PUT /api/owner/leagues/99999999/plan vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | PUT /api/owner/leagues/99999999/plan sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | PUT /api/owner/leagues/99999999/plan chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/auto-plan sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/auto-plan vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/auto-plan sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/auto-plan chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/publish sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/publish vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/publish sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/publish chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/matches/1/reschedule sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/matches/1/reschedule vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/matches/1/reschedule sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/matches/1/reschedule chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/leagues/99999999/matches/1/score sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/leagues/99999999/matches/1/score vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy giải"} |
| admin | POST /api/owner/leagues/99999999/matches/1/score sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/leagues/99999999/matches/1/score chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/owner/bank-events sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/owner/bank-events vai đúng, id không tồn tại | allow | 200 | đạt | [] |
| admin | GET /api/owner/bank-events sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | GET /api/owner/bank-events chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/owner/bank-events/99999999/resolve sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/owner/bank-events/99999999/resolve vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy khoản tiền này"} |
| admin | POST /api/owner/bank-events/99999999/resolve sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/owner/bank-events/99999999/resolve chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/admin/users sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/admin/users sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/admin/users vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":1,"fullName":"Quản trị viên","email":"admin@datsan.local","phone":"0900000001","role":"admin","isActive |
| anon | GET /api/admin/users chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/owners sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/owners sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| anon | POST /api/admin/owners chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/users/99999999/active sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/users/99999999/active sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/admin/users/99999999/active vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy người dùng"} |
| anon | POST /api/admin/users/99999999/active chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/admin/logs sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/admin/logs sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/admin/logs vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":687,"bookingId":1157,"code":"SN01157","action":"cancel","fromStatus":"confirmed","toStatus":"cancelled" |
| anon | GET /api/admin/logs chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | GET /api/admin/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | GET /api/admin/bookings sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | GET /api/admin/bookings vai đúng, id không tồn tại | allow | 200 | đạt | [{"id":998,"code":"SN00998","venueId":39,"venueName":"Sân Bóng Đá Mini Hiệp Phát","courtId":83,"courtName":"Sâ |
| anon | GET /api/admin/bookings chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/bookings/99999999/cancel sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/admin/bookings/99999999/cancel vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| anon | POST /api/admin/bookings/99999999/cancel chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/bookings/99999999/paid sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/bookings/99999999/paid sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/admin/bookings/99999999/paid vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| anon | POST /api/admin/bookings/99999999/paid chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/bookings/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/bookings/99999999/refund sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/admin/bookings/99999999/refund vai đúng, id không tồn tại | allow | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| anon | POST /api/admin/bookings/99999999/refund chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| customer | POST /api/admin/bookings/99999999/attendance sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| owner | POST /api/admin/bookings/99999999/attendance sai vai | 403 | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin | POST /api/admin/bookings/99999999/attendance vai đúng, id không tồn tại | allow | 400 | đạt | {"error":"Kết quả phải là completed hoặc no_show"} |
| anon | POST /api/admin/bookings/99999999/attendance chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| anon | POST /api/auth/email/send chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| anon | PUT /api/auth/email chưa đăng nhập | 401 | 401 | đạt | {"error":"Vui lòng đăng nhập"} |
| khach2→khach1 | GET /api/bookings/1157 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1131 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/2 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1154 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1135 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1133 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1127 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1126 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1125 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1124 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1155 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1130 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1123 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1129 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1122 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1120 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1128 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1121 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1119 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/11 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1156 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/1118 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/5 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/3 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/bookings/4 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/1157/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | PUT /api/bookings/1157/refund-bank sửa tk nhận hoàn | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/1157/transfer đăng pass | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/1131/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | PUT /api/bookings/1131/refund-bank sửa tk nhận hoàn | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/1131/transfer đăng pass | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/2/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | PUT /api/bookings/2/refund-bank sửa tk nhận hoàn | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | POST /api/bookings/2/transfer đăng pass | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/10 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1132 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1152 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1150 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1148 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1146 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1140 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1138 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1142 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1151 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/7 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/6 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/17 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/1153 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/13 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | GET /api/bookings/16 đọc lịch đặt | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/10/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1132/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1152/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1150/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1148/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1146/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1140/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1138/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1142/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1151/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/1153/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach1→khach2 | POST /api/bookings/13/cancel hủy lịch | deny | 404 | đạt | {"error":"Không tìm thấy lịch đặt"} |
| khach2→khach1 | GET /api/requests/1 đọc tin nhờ báo giá | deny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach2→khach1 | GET /api/requests/2 đọc tin nhờ báo giá | deny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach2→khach1 | GET /api/requests/3 đọc tin nhờ báo giá | deny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach2→khach1 | POST /api/requests/3/accept nhận báo giá | denyAny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach2→khach1 | DELETE /api/requests/3 hủy tin báo giá (đang chọn) | deny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach1→khach2 | GET /api/requests/4 đọc tin nhờ báo giá | deny | 404 | đạt | {"error":"Không tìm thấy tin này"} |
| khach1→khach2 | DELETE /api/transfers/1 rút pass của người khác | denyAny | 404 | đạt | {"error":"Không tìm thấy sân pass này"} |
| khach3→khach2 | DELETE /api/transfers/2 rút pass của người khác | denyAny | 404 | đạt | {"error":"Không tìm thấy sân pass này"} |
| khach2→khach1 | DELETE /api/waitlist/3 rút hàng chờ của người khác | deny | 404 | đạt | {"error":"Không tìm thấy lượt chờ"} |
| khach3→kèo | POST /api/matches/1/result báo kết quả kèo không tham gia | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới báo được kết quả"} |
| khach3→kèo | PUT /api/matches/1/bank đặt tk nhận tiền kèo | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới nhập được tài khoản"} |
| khach3→kèo | POST /api/matches/1/topup-received xác nhận đã nhận tiền | denyAny | 409 | đạt | {"error":"Kèo này không có khoản trả thêm"} |
| khach3→kèo | DELETE /api/matches/1 rút khỏi kèo không tham gia | denyAny | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| khach3→kèo | POST /api/matches/2/result báo kết quả kèo không tham gia | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới báo được kết quả"} |
| khach3→kèo | PUT /api/matches/2/bank đặt tk nhận tiền kèo | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới nhập được tài khoản"} |
| khach3→kèo | POST /api/matches/2/topup-received xác nhận đã nhận tiền | denyAny | 409 | đạt | {"error":"Kèo này không có khoản trả thêm"} |
| khach3→kèo | DELETE /api/matches/2 rút khỏi kèo không tham gia | denyAny | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| khach3→kèo | POST /api/matches/4/result báo kết quả kèo không tham gia | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới báo được kết quả"} |
| khach3→kèo | PUT /api/matches/4/bank đặt tk nhận tiền kèo | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới nhập được tài khoản"} |
| khach3→kèo | POST /api/matches/4/topup-received xác nhận đã nhận tiền | denyAny | 409 | đạt | {"error":"Kèo này không có khoản trả thêm"} |
| khach3→kèo | DELETE /api/matches/4 rút khỏi kèo không tham gia | denyAny | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| khach3→kèo | POST /api/matches/5/result báo kết quả kèo không tham gia | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới báo được kết quả"} |
| khach3→kèo | PUT /api/matches/5/bank đặt tk nhận tiền kèo | denyAny | 403 | đạt | {"error":"Chỉ hai đội trong kèo mới nhập được tài khoản"} |
| khach3→kèo | POST /api/matches/5/topup-received xác nhận đã nhận tiền | denyAny | 409 | đạt | {"error":"Kèo này không có khoản trả thêm"} |
| khach3→kèo | DELETE /api/matches/5 rút khỏi kèo không tham gia | denyAny | 404 | đạt | {"error":"Không tìm thấy kèo"} |
| khach1/khach2 | GET /api/notifications danh sách thông báo không giao nhau | rỗng | 200 | đạt | k1=54 k2=14 giao=0 |
| khach2→khach1 | POST /api/notifications/1123/read đánh dấu đã đọc thông báo | deny | 404 | đạt | {"error":"Không tìm thấy thông báo"} |
| khach2→khach1 | POST /api/notifications/1122/read đánh dấu đã đọc thông báo | deny | 404 | đạt | {"error":"Không tìm thấy thông báo"} |
| chusan2→chusan1 | GET /api/bookings/998 đọc lịch đặt | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | GET /api/bookings/997 đọc lịch đặt | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | GET /api/bookings/721 đọc lịch đặt | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/approve approve lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/reject reject lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/cancel cancel lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/paid paid lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/refund refund lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/998/attendance attendance lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | PUT /api/owner/bookings/998 sửa lịch điện thoại | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/approve approve lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/reject reject lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/cancel cancel lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/paid paid lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/refund refund lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings/997/attendance attendance lịch | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | PUT /api/owner/bookings/997 sửa lịch điện thoại | deny | 403 | đạt | {"error":"Lịch đặt này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/bookings đặt lịch điện thoại trên sân A | denyAny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | POST /api/owner/blocks chặn giờ sân A | denyAny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | GET /api/owner/venues/1/schedule?date=2026-12-10 xem lịch sân A | deny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | PUT /api/owner/venues/1 sửa thông tin sân A (thân rỗng) | deny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | POST /api/owner/venues/1/courts thêm sân con vào A | denyAny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | PUT /api/owner/courts/1 sửa sân con của A (thân rỗng) | deny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2 | GET /api/owner/bookings?venueId=1 lọc ?venueId=1 chỉ ra lịch của mình | 0 đơn của sân 1 | 200 | đạt | items=0 |
| chusan2 | GET /api/owner/venues danh sách sân không có sân của chusan1 | không giao | 200 | đạt | n=19 |
| chusan2→chusan1 | GET /api/owner/leagues/1 đọc giải A | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan2→chusan1 | PUT /api/owner/leagues/1 sửa giải A | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/leagues/1/teams thêm đội vào giải A | denyAny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/leagues/1/fixtures xếp lịch giải A | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/leagues/1/publish công bố giải A | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan2→chusan1 | DELETE /api/owner/leagues/1 xóa giải A | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan1→chusan2 | GET /api/owner/leagues/3 đọc giải B (đã kết thúc) | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan1→chusan2 | PUT /api/owner/leagues/3 sửa giải B | deny | 403 | đạt | {"error":"Giải này không thuộc sân của bạn"} |
| chusan1 | GET /api/owner/requests ids báo giá của A | - | 200 | đạt | offers=1,2,3,4,5 |
| chusan2→chusan1 | DELETE /api/owner/offers/1 rút báo giá của A | deny | 403 | đạt | {"error":"Báo giá này không thuộc sân của bạn"} |
| chusan2→chusan1 | DELETE /api/owner/offers/2 rút báo giá của A | deny | 403 | đạt | {"error":"Báo giá này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/requests/4/offers gửi báo giá cho tin nhờ của sân khác (tin 4: sân 7) | denyAny | 403 | đạt | {"error":"Sân này không thuộc tài khoản của bạn"} |
| chusan2→chusan1 | POST /api/owner/bank-events/1/resolve xử lý khoản ngân hàng | deny | 404 | đạt | {"error":"Không tìm thấy khoản tiền này"} |
| chusan2→chusan1 | POST /api/owner/transfers/1/confirm xác nhận pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/transfers/1/reject từ chối pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/transfers/2/confirm xác nhận pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/transfers/2/reject từ chối pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/transfers/3/confirm xác nhận pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/transfers/3/reject từ chối pass | denyAny | 403 | đạt | {"error":"Sân pass này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/1/confirm-part xác nhận kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/1/cancel hủy kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/1/refund hoàn tiền kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/2/confirm-part xác nhận kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/2/cancel hủy kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/2/refund hoàn tiền kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/4/confirm-part xác nhận kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/4/cancel hủy kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/4/refund hoàn tiền kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/5/confirm-part xác nhận kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/5/cancel hủy kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan2→chusan1 | POST /api/owner/matches/5/refund hoàn tiền kèo | denyAny | 403 | đạt | {"error":"Kèo này không thuộc sân của bạn"} |
| chusan1 | POST /api/admin/users/4/active khóa tài khoản | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| khach1 | POST /api/admin/users/5/active khóa tài khoản | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| khach1 | POST /api/admin/owners tạo chủ sân | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| chusan1 | POST /api/admin/owners tạo chủ sân | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | POST /api/owner/bookings/998/approve approve lịch | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | POST /api/owner/bookings/998/reject reject lịch | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | POST /api/owner/blocks chặn giờ | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | POST /api/owner/bookings đặt lịch điện thoại | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | PUT /api/owner/venues/1 sửa sân | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route chủ sân | PUT /api/owner/leagues/1 sửa giải | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route khách | POST /api/bookings đặt sân | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| admin→route khách | POST /api/bookings/1157/cancel hủy lịch của khách | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| chusan1 | GET /api/admin/bookings route admin: lịch /api/admin/bookings | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| khach1 | GET /api/owner/bookings route chủ sân: /api/owner/bookings | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
| khach2 | GET /api/owner/venues/1/schedule?date=2026-12-10 đọc lịch sân bằng route chủ sân | deny | 403 | đạt | {"error":"Bạn không có quyền thực hiện thao tác này"} |
