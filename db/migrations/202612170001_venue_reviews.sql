-- Đánh giá sân bằng sao. Mỗi đơn đã đá có tối đa một đánh giá (UNIQUE booking_id); điểm trung bình và số lượt tính lúc đọc theo venue_id, không lưu sẵn.
-- Bản cài cũ có sẵn dữ liệu: chỉ thêm bảng mới, không đụng dòng nào. Chạy lại nhiều lần vẫn an toàn (CREATE TABLE IF NOT EXISTS).
-- Chọn đúng database trước khi chạy.

CREATE TABLE IF NOT EXISTS venue_reviews (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  venue_id   INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  stars      TINYINT UNSIGNED NOT NULL,
  comment    VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uq_review_booking (booking_id),
  INDEX idx_review_venue (venue_id),
  CONSTRAINT chk_review_stars CHECK (stars BETWEEN 1 AND 5),
  CONSTRAINT fk_review_booking FOREIGN KEY (booking_id) REFERENCES bookings (id),
  CONSTRAINT fk_review_venue FOREIGN KEY (venue_id) REFERENCES venues (id),
  CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
