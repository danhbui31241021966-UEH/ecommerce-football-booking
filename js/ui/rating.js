// Đánh giá sân: hiển thị sao, xếp hạng và hộp chọn sao. Dùng chung cho trang chủ, tìm sân, chi tiết sân và lịch đặt.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const vn = (n) => String(n).replace('.', ',');

/** Hàng sao + điểm + số lượt. Chưa có lượt nào: nói rõ chưa có đánh giá. Nhãn đọc được cho trình đọc màn hình. */
export function ratingHtml(v, { compact = false } = {}) {
  if (!v.ratingCount) return '<span class="rating rating-none">Chưa có đánh giá</span>';
  const full = Math.round(v.ratingAverage);
  const label = `Đánh giá ${vn(v.ratingAverage)} trên 5 sao, ${v.ratingCount} lượt`;
  return `<span class="rating" role="img" aria-label="${label}"><span class="stars" aria-hidden="true">${'★'.repeat(full)}<span class="off">${'★'.repeat(5 - full)}</span></span> <b class="num">${vn(v.ratingAverage)}</b>${compact ? '' : ' '}<span class="rating-count" aria-hidden="true">(${v.ratingCount} lượt)</span></span>`;
}

/** Sân đã có ít nhất một lượt, điểm giảm dần; bằng điểm thì nhiều lượt hơn trước, rồi theo tên. */
export function rankByRating(venues) {
  return venues
    .filter((v) => v.ratingCount > 0)
    .sort((a, b) => b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount || a.name.localeCompare(b.name, 'vi'));
}

/** Hộp đánh giá cho một đơn đã đá: nhóm radio chọn sao (bàn phím: phím mũi tên), nhận xét tùy chọn. */
export function reviewFormHtml(b) {
  const name = `stars-${b.id}`;
  return `<form class="review-form" data-review="${b.id}" aria-label="Đánh giá ${esc(b.venueName)}">
    <fieldset class="star-pick"><legend>Bạn chấm sân này mấy sao?</legend>
      ${[1, 2, 3, 4, 5].map((n) => `<input type="radio" name="${name}" id="${name}-${n}" value="${n}" required><label for="${name}-${n}" title="${n} sao"><span aria-hidden="true">★</span><span class="sr-only">${n} sao</span></label>`).join('')}
    </fieldset>
    <label class="review-comment"><span class="muted">Nhận xét (không bắt buộc)</span><textarea class="textarea" name="comment" rows="2" maxlength="500" placeholder="Mặt sân, đèn, chỗ gửi xe, chủ sân…"></textarea></label>
    <div class="actions"><button type="submit" class="btn btn-sm btn-lime">Gửi đánh giá</button></div>
  </form>`;
}
