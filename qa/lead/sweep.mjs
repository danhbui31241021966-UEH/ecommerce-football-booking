// Quét mọi trang theo vai trò ở nhiều khổ màn: tràn ngang, lỗi console, request hỏng, ảnh vỡ, link ra ngoài.
// node qa/lead/sweep.mjs <base> <tag> [w1,w2,...]   → qa/lead/out/sweep-<tag>.json + ảnh qa/lead/out/sweep-<tag>/<vai>-<trang>-<khổ>.png
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.argv[2] || 'https://ggo.srv1741374.hstgr.cloud';
const TAG = process.argv[3] || 'live';
const WIDTHS = (process.argv[4] || '390,1440,1920').split(',').map(Number);
const OUT = `qa/lead/out/sweep-${TAG}`;
fs.mkdirSync(OUT, { recursive: true });

const PUBLIC = ['/', '/products', '/product-detail?id=1', '/product-detail?id=6', '/transfers', '/matches', '/leagues', '/league?id=1', '/about', '/login', '/register', '/cart', '/verify-email?t=sai', '/khong-co-trang-nay'];
const CUSTOMER = ['/', '/products', '/product-detail?id=1', '/cart', '/my-bookings', '/notifications', '/account', '/transfers', '/matches', '/match-new', '/requests', '/request-new', '/leagues'];
const OWNER = ['/owner', '/owner-schedule', '/owner-bookings', '/owner-leagues', '/owner-requests', '/owner-settings', '/notifications'];
const ADMIN = ['/admin', '/admin-bookings', '/admin-logs', '/notifications'];
const ROLES = [['guest', PUBLIC], ['customer', CUSTOMER], ['owner', OWNER], ['admin', ADMIN]];

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const rows = [];
const ext = new Map();
for (const w of WIDTHS) {
  for (const [role, pages] of ROLES) {
    const c = await b.newContext({ viewport: { width: w, height: w < 600 ? 844 : w >= 1900 ? 1080 : 900 }, isMobile: w < 600, hasTouch: w < 600 });
    const p = await c.newPage();
    let cur = { console: [], failed: [] };
    p.on('console', (m) => { if (m.type() === 'error') cur.console.push(m.text().slice(0, 300)); });
    p.on('pageerror', (e) => cur.console.push('PAGEERR ' + e.message.slice(0, 300)));
    p.on('response', (r) => { if (r.status() >= 400) cur.failed.push(`${r.status()} ${r.url().replace(BASE, '')}`.slice(0, 200)); });
    p.on('requestfailed', (r) => cur.failed.push(`FAILED ${r.url().replace(BASE, '')} ${r.failure()?.errorText || ''}`.slice(0, 200)));
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    if (role !== 'guest') await p.evaluate(async (r) => { const { api } = await import('/js/api.js'); await api.proto.quickLogin(r); }, role);
    for (const path of pages) {
      cur = { console: [], failed: [] };
      let status = 0, err = '';
      try { const r = await p.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 }); status = r?.status() || 0; } catch (e) { err = e.message.split('\n')[0]; }
      await p.waitForTimeout(500);
      const m = await p.evaluate(() => {
        const de = document.documentElement;
        const vw = de.clientWidth;
        const over = [];
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.position === 'fixed' && cs.visibility === 'hidden') continue;
          if (r.right > vw + 1 || r.left < -1) {
            // bỏ qua phần tử nằm trong vùng cuộn ngang có chủ ý
            let a = el.parentElement, scrolled = false;
            while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { scrolled = true; break; } a = a.parentElement; }
            if (!scrolled) over.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ').slice(0, 2).join('.')} [${Math.round(r.left)}..${Math.round(r.right)}]`);
          }
        }
        const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.getAttribute('src'));
        const links = [...document.querySelectorAll('a[href]')].map((a) => [a.getAttribute('href'), a.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)]).filter(([h]) => /^(https?:|tel:|mailto:|\/\/)/.test(h));
        const main = document.querySelector('main');
        const mr = main ? main.getBoundingClientRect() : null;
        return { vw, scrollW: de.scrollWidth, over: over.slice(0, 8), overN: over.length, imgs, links, title: document.title, h1: document.querySelector('h1')?.textContent.trim().slice(0, 80) || '', textLen: document.body.innerText.length, mainBox: mr ? [Math.round(mr.left), Math.round(mr.right)] : null, url: location.pathname + location.search };
      }).catch((e) => ({ evalErr: e.message }));
      const name = `${role}-${path.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home'}-${w}`;
      await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }).catch(() => {});
      for (const [h, t] of m.links || []) { if (!ext.has(h)) ext.set(h, { text: t, on: `${role} ${path}` }); }
      rows.push({ w, role, path, status, err, landed: m.url, title: m.title, h1: m.h1, textLen: m.textLen, hOverflow: (m.scrollW || 0) > (m.vw || 0) + 1 ? `${m.scrollW}>${m.vw}` : '', over: m.over, overN: m.overN, brokenImgs: m.imgs, console: cur.console, failed: cur.failed, shot: `${OUT}/${name}.png` });
      const flag = [(m.scrollW || 0) > (m.vw || 0) + 1 ? 'HSCROLL' : '', m.overN ? `OVER${m.overN}` : '', cur.console.length ? `CONSOLE${cur.console.length}` : '', cur.failed.length ? `FAILED${cur.failed.length}` : '', (m.imgs || []).length ? 'IMG' : '', err ? 'ERR' : ''].filter(Boolean).join(' ');
      console.log(w, role, path, status, '→', m.url, flag || 'ok');
    }
    await c.close();
  }
}
await b.close();
fs.writeFileSync(`qa/lead/out/sweep-${TAG}.json`, JSON.stringify({ base: BASE, rows, ext: [...ext].map(([href, v]) => ({ href, ...v })) }, null, 1));
console.log('ext links', ext.size);
