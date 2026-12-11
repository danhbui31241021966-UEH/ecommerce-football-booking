-- Trả tại sân (tiền mặt). venues.allow_pay_at_venue: chủ sân bật thì khách được chọn trả tại sân (mặc định tắt, sân cũ giữ nguyên).
-- bookings.pay_method: cách khách chọn trả cho đơn này, chọn lúc đặt và không đổi nữa; đơn cũ đều là chuyển khoản.
-- Bản cài cũ có sẵn dữ liệu: chỉ thêm cột, không đổi dòng nào. Chạy lại nhiều lần vẫn an toàn.
-- Chọn đúng database trước khi chạy.

SET @ggo_cols = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'venues' AND column_name = 'allow_pay_at_venue'
);
SET @ggo_sql = IF(@ggo_cols = 0,
  'ALTER TABLE venues ADD COLUMN allow_pay_at_venue TINYINT(1) NOT NULL DEFAULT 0 AFTER requires_approval',
  'SELECT 1');
PREPARE ggo_stmt FROM @ggo_sql;
EXECUTE ggo_stmt;
DEALLOCATE PREPARE ggo_stmt;

SET @ggo_cols = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'bookings' AND column_name = 'pay_method'
);
SET @ggo_sql = IF(@ggo_cols = 0,
  "ALTER TABLE bookings ADD COLUMN pay_method ENUM('transfer','venue') NOT NULL DEFAULT 'transfer' AFTER payment_status",
  'SELECT 1');
PREPARE ggo_stmt FROM @ggo_sql;
EXECUTE ggo_stmt;
DEALLOCATE PREPARE ggo_stmt;
