// Tiện ích chung cho script QA khách. Chạy từ thư mục gốc repo: node qa/khach/<file>.mjs
import { chromium } from 'playwright';
export const U = process.env.U || 'http://127.0.0.1:4100';
export const IMG = 'docs/qa/anh/khach/';
export async function open(w = 390, opts = {}) {
  const b = await chromium.launch(); // Chromium của Playwright, headless; không dùng Chrome của người dùng
  process.on('exit', () => { try { b.process()?.kill(); } catch {} }); // lỗi giữa chừng cũng không để lại trình duyệt
  const c = await b.newContext({ viewport: { width: w, height: w > 600 ? 860 : 844 }, isMobile: w < 600, hasTouch: w < 600, ...opts });
  const p = await c.newPage();
  const logs = [];
  p.on('console', (m) => { if (['error'].includes(m.type())) logs.push(`[${m.type()}] ${p.url().replace(U, '')} ${m.text()}`); });
  p.on('pageerror', (e) => logs.push('PAGEERR ' + p.url().replace(U, '') + ' ' + e.message));
  return { b, c, p, logs };
}
export const api = (p, expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return await (${expr})(api)})()`);
export async function reset(p) { await p.goto(U + '/'); await api(p, 'a=>a.proto.resetDemo()'); await api(p, 'a=>a.logout()').catch(() => {}); }
export const now = async (p) => (await api(p, 'a=>a.meta()')).now;
export async function tua(p, hm) { // tua đồng hồ mock tới hm của ngày mock hiện tại (hoặc ngày sau nếu đã qua)
  const n = await now(p); const m = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
  let add = m(hm) - m(n.slice(11, 16)); if (add < 0) add += 1440;
  await api(p, `a=>a.proto.advanceClock(${add})`); return now(p);
}
export async function login(p, who) {
  await p.goto(U + '/login.html');
  await p.fill('#identifier', who); await p.fill('#password', 'Matkhau@123');
  await Promise.all([p.waitForURL((u) => !u.pathname.includes('login')), p.click('#auth-form button[type=submit]')]);
  await p.waitForLoadState('networkidle');
}
export const shot = (p, name, full = false) => p.screenshot({ path: IMG + name + '.png', fullPage: full });
export const txt = (p, sel = 'body') => p.locator(sel).first().innerText();
