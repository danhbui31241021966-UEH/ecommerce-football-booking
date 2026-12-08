// Đăng nhập / đăng ký: gọi api.login / api.register rồi chuyển về trang đích theo vai trò.
import { api, MODE } from '/js/api.js';
import { mountShell, getUser } from '/js/ui/shell.js';
import { safeNext as sameOriginPath } from '/js/safe-next.js';
import { isTemporary, mailErrorText } from '/js/mail.js';

const form = document.getElementById('auth-form');
const errorBox = document.getElementById('form-error');
const next = new URLSearchParams(location.search).get('next');
const safeNext = sameOriginPath(next, location.origin);
const HOME = { customer: '/', owner: '/owner.html', admin: '/admin.html' };

async function showBookingContext() {
  const box = document.getElementById('booking-context');
  if (!box || !safeNext) return;
  try {
    const target = new URL(safeNext, location.origin);
    if (target.origin !== location.origin || !['/product-detail', '/product-detail.html'].includes(target.pathname)) return;
    const params = target.searchParams;
    const id = params.get('id');
    const date = params.get('date') || '';
    const slot = params.get('slot') || '';
    const courtId = params.get('court');
    if (!/^\d+$/.test(id || '') || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot) || !/^\d+$/.test(courtId || '') || params.get('book') !== '1') return;
    const [year, month, day] = date.split('-').map(Number);
    const dateObj = new Date(Date.UTC(year, month - 1, day));
    if (dateObj.getUTCFullYear() !== year || dateObj.getUTCMonth() !== month - 1 || dateObj.getUTCDate() !== day) return;
    const venue = await api.venue(id);
    const court = venue.courts?.find((item) => String(item.id) === courtId);
    if (!venue.name || !court?.name) return;
    const dateLabel = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }).format(dateObj);
    box.textContent = `Đang đặt ${venue.name} · ${court.name} · ${dateLabel} lúc ${slot}.`;
    box.hidden = false;
  } catch {
    // Thiếu sân hoặc API không truy cập được: giữ nguyên trang đăng nhập/đăng ký.
  }
}
void showBookingContext();

// Giữ ?next= khi chuyển qua lại giữa hai trang
if (safeNext) {
  const alt = document.getElementById('alt-link');
  alt.href += `?next=${encodeURIComponent(safeNext)}`;
}

// Email chỉ bắt buộc khi có xác minh (mock, hoặc backend đã cấu hình mail); không có thì để trống được.
// Chạy nền: trình xử lý submit phải gắn ngay khi trang tải (không chờ mạng), nếu không bấm sớm sẽ gửi form theo kiểu trình duyệt.
let mailOn = false;
const emailInput = form.elements.namedItem('email');
const mailReady = (async () => {
  mailOn = !!api.email && (await api.email.enabled().catch(() => false));
  if (emailInput && !mailOn) {
    emailInput.required = false;
    document.getElementById('email-hint').textContent = 'Không bắt buộc.';
  }
})();

const showError = (msg) => {
  errorBox.textContent = msg;
  errorBox.hidden = !msg;
};

// Lỗi gắn với một ô: hiện ngay dưới ô đó và đưa con trỏ vào ô.
function clearFieldErrors() {
  form.querySelectorAll('.field.error').forEach((f) => {
    f.classList.remove('error');
    f.querySelector('.field-msg')?.remove();
    f.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  });
}
function showFieldError(input, msg) {
  const field = input.closest('.field');
  field.classList.add('error');
  const note = document.createElement('span');
  note.className = 'field-msg';
  note.id = `${input.name}-msg`;
  note.setAttribute('role', 'alert');
  note.textContent = msg;
  field.append(note);
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', note.id);
  input.focus();
}
// Ô bắt buộc còn trống: chỉ kiểm có hay không có chữ, ô đầu tiên theo thứ tự trên form.
function firstEmptyRequired() {
  return [...form.querySelectorAll('input[required]')].find((i) => !i.value.trim());
}

(async () => {
  await mountShell();
  if (getUser()) location.replace(safeNext || HOME[getUser().role] || '/');
})();

// Khối tài khoản demo. Prototype: ba nút khai sẵn trong html. Bản thật: khách và chủ sân (không quản trị) theo danh sách server trả ở /api/meta,
// đăng nhập bằng đúng đường đăng nhập thường; các tài khoản này dùng chung nên server không cho đổi email hay gửi mail xác nhận.
const demo = document.getElementById('demo-accounts');
async function showDemo() {
  if (MODE !== 'real') { demo.hidden = false; return; }
  try {
    const { demoAccounts } = await api.meta();
    if (!demoAccounts?.accounts?.length) return;
    const label = demo.querySelector('span'); const code = document.createElement('code'); code.textContent = demoAccounts.password;
    label.textContent = 'Tài khoản demo dùng chung, mật khẩu '; label.append(code);
    demo.querySelectorAll('button').forEach((x) => x.remove());
    for (const a of demoAccounts.accounts) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.dataset.identifier = a.email; btn.textContent = a.label;
      demo.append(btn);
    }
    demo.dataset.password = demoAccounts.password;
    demo.hidden = false;
  } catch { /* không lấy được danh sách: không hiện khối demo */ }
}
if (demo) {
  demo.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-identifier]');
    if (!button) return;
    form.elements.namedItem('identifier').value = button.dataset.identifier;
    form.elements.namedItem('password').value = demo.dataset.password || 'Matkhau@123';
    form.requestSubmit();
  });
  void showDemo();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  await mailReady; // quyết định email bắt buộc hay không phải xong trước khi kiểm ô trống
  showError('');
  clearFieldErrors();
  const empty = firstEmptyRequired();
  if (empty) {
    showFieldError(empty, `Nhập ${form.querySelector(`label[for="${empty.id}"]`).textContent.toLowerCase()}`);
    return;
  }
  const body = Object.fromEntries(new FormData(form));
  const btn = form.querySelector('button[type=submit]');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Đang xử lý…';
  try {
    const registering = form.dataset.mode === 'register';
    const { user } = await (registering ? api.register(body) : api.login(body));
    const dest = safeNext || HOME[user.role] || '/';
    if (registering && user.email && mailOn) {
      // Tài khoản đã tạo; gửi mail xác nhận. Không gửi được thì nói rõ rồi cho đi tiếp, xác nhận sau ở trang Tài khoản.
      try {
        await api.email.sendVerify();
        sessionStorage.setItem('ggo.flash', `Đã gửi mail xác nhận tới ${user.email}. Bấm liên kết trong mail để xác nhận.`);
      } catch (mailErr) {
        const notice = document.getElementById('mail-notice');
        document.getElementById('mail-notice-text').textContent = `Tài khoản đã được tạo. ${isTemporary(mailErr) ? mailErrorText(mailErr) : 'Chưa gửi được mail xác nhận.'} Email của bạn đang ở trạng thái chưa xác nhận; bạn có thể gửi lại trong trang Tài khoản.`;
        form.hidden = true;
        notice.hidden = false;
        document.getElementById('mail-notice-go').addEventListener('click', () => { location.href = dest; });
        document.getElementById('mail-notice-go').focus();
        return;
      }
    }
    location.href = dest;
  } catch (err) {
    btn.disabled = false;
    btn.textContent = label;
    const input = err.field && form.elements.namedItem(err.field);
    if (input) return showFieldError(input, err.message);
    showError(err.message);
    form.querySelector('input').focus();
  }
});
