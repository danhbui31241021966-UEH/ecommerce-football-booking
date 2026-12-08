// Quét các màn khách: mở được, lỗi console, tràn ngang, nút nhỏ hơn 40px, chữ cũ (booking/slot/nhượng/chào giá). Chạy: node qa/khach/quet.mjs
import { open, reset, now, tua, api, txt, shot, login, U } from './h.mjs';
const pages = ['/', '/products.html', '/cart.html', '/login.html', '/register.html', '/transfers.html', '/matches.html', '/match-new.html', '/requests.html', '/request-new.html', '/leagues.html', '/league.html?id=1', '/about.html', '/my-bookings.html', '/notifications.html', '/account.html'];
for (const w of [390, 1440]) {
  const { b, p, logs } = await open(w);
  await reset(p); await tua(p, '10:00'); await login(p, 'khach1@datsan.local');
  for (const u of pages) {
    logs.length = 0;
    await p.goto(U + u); await p.waitForTimeout(1200);
    const info = await p.evaluate(() => {
      const ov = document.documentElement.scrollWidth - window.innerWidth;
      const small = [...document.querySelectorAll('a,button,input,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 36 || r.width < 36) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]') && !(e.type==='checkbox'||e.type==='radio'); }).map(e => (e.innerText || e.getAttribute('aria-label') || e.name || e.tagName).trim().slice(0, 25) + ` ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
      const t = document.body.innerText; const old = [...t.matchAll(/\b(booking|slot|nhượng|chào giá|Booking|Slot|Nhượng|Chào giá)\b/g)].map(m => m[0]);
      return { ov, small: small.slice(0, 6), nsmall: small.length, old: [...new Set(old)], h1: document.querySelector('h1')?.innerText, len: t.length };
    });
    console.log(w, u, JSON.stringify(info), logs.length ? logs.slice(0,2) : '');
    await shot(p, 'quet' + w + '-' + u.replace(/[^a-z0-9]+/gi, '').slice(0, 14), false);
  }
  await b.close();
}
