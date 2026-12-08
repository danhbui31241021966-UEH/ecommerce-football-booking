-- Trạng thái xác nhận email của tài khoản. Bản cài cũ có sẵn dữ liệu: thêm cột, mọi email hiện có coi là chưa xác nhận. Chạy lại nhiều lần vẫn an toàn.
-- Chọn đúng database trước khi chạy.

SET @ggo_cols = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'email_verified_at'
);
SET @ggo_sql = IF(@ggo_cols = 0,
  'ALTER TABLE users ADD COLUMN email_verified_at DATETIME NULL AFTER email',
  'SELECT 1');
PREPARE ggo_stmt FROM @ggo_sql;
EXECUTE ggo_stmt;
DEALLOCATE PREPARE ggo_stmt;
