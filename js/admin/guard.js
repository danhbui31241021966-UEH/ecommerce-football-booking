// Khu quản trị chỉ dành cho admin: người khác thấy câu giải thích giống khu chủ sân, không thấy khung quản trị.
import { api } from '/js/api.js';

export async function adminOnly() {
  let user = null;
  try {
    ({ user } = await api.me());
  } catch {
    /* coi như chưa đăng nhập */
  }
  if (user?.role === 'admin') return true;
  const main = document.querySelector('main');
  main.className = 'container';
  main.innerHTML = `<div class="empty"><p>Màn này dành cho quản trị viên. ${user ? 'Tài khoản hiện tại không phải quản trị viên.' : 'Bạn chưa đăng nhập.'}</p>
    ${api.proto ? '<button class="btn btn-primary" id="to-admin" type="button">Vào bằng tài khoản quản trị demo</button>' : '<a class="btn btn-primary" href="/login.html">Đăng nhập</a>'}</div>`;
  document.getElementById('to-admin')?.addEventListener('click', async () => {
    await api.proto.quickLogin('admin');
    location.reload();
  });
  return false;
}
