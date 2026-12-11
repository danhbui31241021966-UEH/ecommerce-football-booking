// "VÀO!" kèm pháo giấy ngắn khi khách vừa có sân. Chỉ phụ thuộc trạng thái đơn (confirmed) và dòng lịch sử ghi lúc đơn sang confirmed,
// không phụ thuộc tên nút hay câu chữ; mỗi lần sang confirmed ăn mừng đúng một lần trên trình duyệt này (tải lại không bắn lại).
// prefers-reduced-motion: không dựng gì cả, trang đơn đã nói rõ "Đã có sân".
import { vnToMs } from '/js/ui/format.js';

const FRESH_MS = 3 * 60 * 1000; // đơn mở lại sau lâu (hoặc đơn mẫu cũ) thì không ăn mừng
const COLORS = ['#c8f03c', '#e9ff7a', '#f6f4ee', '#2f7d4f', '#0d0e0b'];
const PIECES = 26;
const LIFE_MS = 1900;

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function seen(key) {
  try { if (localStorage.getItem(key)) return true; localStorage.setItem(key, '1'); } catch { /* không lưu được thì thôi, vẫn có giới hạn tươi */ }
  return false;
}

function burst() {
  const root = document.createElement('div');
  root.className = 'cheer';
  root.setAttribute('aria-hidden', 'true');
  root.dataset.cheer = '';
  const word = document.createElement('span');
  word.className = 'cheer-word';
  word.textContent = 'VÀO!';
  root.append(word);
  for (let i = 0; i < PIECES; i++) {
    const p = document.createElement('i');
    const a = (Math.PI * (0.15 + 0.7 * Math.random())); // toả lên nửa trên rồi rơi xuống
    const r = 160 + Math.random() * 220;
    const dx = Math.cos(a) * r * (i % 2 ? 1 : -1), up = -Math.sin(a) * r, rot = Math.random() * 720 - 360;
    // Giá trị giữa và cuối tính sẵn ở đây để keyframe không phải calc() ở mỗi khung hình.
    p.style.cssText = `--dx:${dx.toFixed(0)}px;--up:${up.toFixed(0)}px;--end:${(up + 120 + Math.random() * 160).toFixed(0)}px;--rot:${rot.toFixed(0)}deg;--mid:${(rot / 2).toFixed(0)}deg;--d:${(Math.random() * 120).toFixed(0)}ms;background:${COLORS[i % COLORS.length]}`;
    root.append(p);
  }
  document.body.append(root);
  setTimeout(() => root.remove(), LIFE_MS);
}

/** Gọi sau khi vẽ trang đơn. b: đơn; nowStr: giờ server (meta.now); role: vai người xem. */
export function cheerIfNew(b, nowStr, role) {
  if (role !== 'customer' || b?.status !== 'confirmed') return false;
  const to = [...(b.history || [])].reverse().find((h) => h.toStatus === 'confirmed');
  if (!to?.createdAt) return false;
  if (vnToMs(nowStr) - vnToMs(to.createdAt) > FRESH_MS) return false;
  if (seen(`ggo.cheer.${b.id}.${to.createdAt}`)) return false;
  if (reduced()) return false;
  burst();
  return true;
}
