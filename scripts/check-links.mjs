// Kê và kiểm sống mọi link ra ngoài mà giao diện có thể render. Cần mạng nên KHÔNG nằm trong npm test.
//
//   node scripts/check-links.mjs                 kê + kiểm bằng HTTP (Node fetch)
//   node scripts/check-links.mjs --browser       link nào HTTP không kết luận được thì mở lại bằng Chrome hệ thống
//   node scripts/check-links.mjs --browser=all   mở lại mọi link http(s) bằng Chrome
//   node scripts/check-links.mjs --offline       chỉ kê, không gọi mạng
//   node scripts/check-links.mjs --json out.json ghi thêm bảng kê dạng JSON (mặc định e2e/out/links-report.json)
//
// Nguồn kê (chỉ đọc, không đoán nghĩa): mock/*.json (link giải, bản đồ, nguồn dữ liệu sân, ghi công ảnh, ngân hàng → ảnh QR,
// số điện thoại), các trang *.html ở gốc, và chuỗi http(s) viết thẳng trong js/**. Một link giả hay thật do dữ liệu quyết định
// (có giá trị hay để trống); script chỉ cho biết link có mở được không.
//
// Kết quả mỗi link http(s):
//   ok            trả 2xx tới trang đích
//   dead          404/410, lỗi DNS/kết nối, hoặc 5xx
//   blocked       403/429/503...: site có thể chặn bot, trang vẫn có thể sống; xem lại bằng --browser hoặc bằng tay
//   login-wall    chuyển sang trang đăng nhập (zalo.me/g/... luôn thế với khách chưa đăng nhập, dù mã nhóm sai): KHÔNG kết luận được
//   unverified    tel:/mailto:, chỉ kiểm định dạng
// Mã thoát: 1 nếu có link dead; blocked và login-wall không làm hỏng lượt chạy nhưng được liệt kê để người xem.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const OFFLINE = !!flag('offline');
const BROWSER = flag('browser');
const outIdx = args.indexOf('--json');
const OUT = outIdx >= 0 ? args[outIdx + 1] : 'e2e/out/links-report.json';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const items = []; // { url, kind, surface, source }
const add = (url, kind, surface, source) => { if (url) items.push({ url: String(url).trim(), kind, surface, source }); };

// ---- mock/venues.json ----
const venues = Object.values(json('mock/venues.json'));
for (const v of venues) {
  const src = `mock/venues.json #${v.id} ${v.name}`;
  add(v.mapsUrl, 'link', 'Trang sân: nút "Mở Google Maps"', src);
  for (const s of v.dataSource?.sources || []) add(s.url, 'link', 'Trang sân: dòng "Nguồn dữ liệu"', src);
  if (v.imageCredit?.url) add(v.imageCredit.url, 'link', 'Trang sân: ghi công ảnh dưới ảnh', src);
  add(v.phone && `tel:${v.phone}`, 'tel', 'Trang sân: dòng Điện thoại; nút liên hệ ở thẻ giải khi giải không có link', src);
  if (v.bank?.bin && v.bank?.account) {
    const q = new URLSearchParams({ amount: '100000', addInfo: 'GGO', accountName: v.bank.accountName });
    add(`https://img.vietqr.io/image/${v.bank.bin}-${v.bank.account}-compact2.svg?${q}`, 'image', 'Mã QR chuyển khoản (đơn đặt, giữ chỗ, kèo, pass)', src);
  }
}

// ---- mock/bookings.json ----
const bk = json('mock/bookings.json');
for (const [i, L] of [bk.league, ...(bk.moreLeagues || [])].entries()) {
  if (!L) continue;
  const src = `mock/bookings.json ${i === 0 ? 'league' : `moreLeagues[${i - 1}]`} ${L.name}`;
  add(L.link, 'link', 'Trang giải + thẻ giải + trang chủ: nhóm Zalo/fanpage', src);
  for (const t of L.teams || []) add(t.phone && `tel:${t.phone}`, 'tel', 'Khu chủ sân: đội trong giải (người mẫu)', `${src} / ${t.name}`);
}
for (const pb of bk.phoneBookings || []) add(pb.phone && `tel:${pb.phone}`, 'tel', 'Khu chủ sân: khách đặt qua điện thoại (người mẫu)', `mock/bookings.json phoneBookings ${pb.name}`);

// ---- mock/users.json ----
for (const u of json('mock/users.json').users || []) add(u.phone && `tel:${u.phone}`, 'tel', 'Tài khoản mẫu: số dùng để đăng nhập; hiện ở khu chủ sân khi người đó đặt sân', `mock/users.json ${u.email}`);

// ---- *.html và js/** ----
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = [...fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')), ...walk('js').filter((f) => f.endsWith('.js'))];
const URL_RE = /(https?:\/\/[^\s"'`<>)\\]+|mailto:[^\s"'`<>)\\]+)/g;
const stripComments = (f, t) => (f.endsWith('.html') ? t.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' ')) : t.split('\n').map((l) => (/^\s*(\/\/|\*|\/\*)/.test(l) ? '' : l)).join('\n'));
for (const f of files) {
  const text = stripComments(f, read(f));
  for (const m of text.matchAll(URL_RE)) {
    const url = m[1].replace(/[.,;]+$/, '');
    if (/w3\.org|\$\{|\/\/(127\.0\.0\.1|localhost)|^mailto:$/.test(url)) continue;
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    const kind = (f.endsWith('.html') && /(og:|canonical)/.test(text.slice(Math.max(0, m.index - 120), m.index))) || (f.endsWith('.js') && /^const SITE\b/.test(text.slice(text.lastIndexOf('\n', m.index) + 1))) ? 'meta' : /vietqr/.test(url) ? 'image' : /placeholder=/.test(before) ? 'placeholder' : 'link';
    add(url, kind, kind === 'meta' ? 'Thẻ og:/canonical/SITE dùng để chia sẻ (khách không bấm)' : kind === 'placeholder' ? 'Chữ gợi ý trong ô nhập (không phải link)' : 'Viết thẳng trong mã', f);
  }
}
for (const f of files.filter((x) => x.endsWith('.html'))) {
  for (const m of stripComments(f, read(f)).matchAll(/href="(tel:[^"]+|mailto:[^"]+)"/g)) add(m[1], m[1].startsWith('tel:') ? 'tel' : 'mailto', 'Viết thẳng trong HTML', f);
}

// ---- gộp theo url ----
const byUrl = new Map();
for (const it of items) {
  const k = it.url;
  if (!byUrl.has(k)) byUrl.set(k, { url: k, kind: it.kind, refs: [] });
  byUrl.get(k).refs.push({ surface: it.surface, source: it.source });
}
const rows = [...byUrl.values()];

// ---- kiểm ----
const isHttp = (u) => /^https?:\/\//i.test(u);
const isLoginWall = (finalUrl, reqUrl) => !/\/login\b/i.test(reqUrl) && /(^|\.)id\.zalo\.me\/account\/login|accounts\.google\.com|\/login\b/i.test(finalUrl);
function classify(status, finalUrl, reqUrl) {
  if (status >= 200 && status < 300) return isLoginWall(finalUrl, reqUrl) ? 'login-wall' : 'ok';
  if ([401, 403, 429, 503].includes(status)) return 'blocked';
  return 'dead';
}
async function httpCheck(url) {
  for (const method of ['GET']) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch(url, { method, redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': UA, 'accept-language': 'vi,en;q=0.8', accept: 'text/html,image/*,*/*' } });
      clearTimeout(t);
      await r.arrayBuffer().catch(() => {});
      return { status: r.status, finalUrl: r.url, verdict: classify(r.status, r.url, url), via: 'http' };
    } catch (e) { return { status: 0, finalUrl: '', verdict: 'dead', via: 'http', error: String(e.cause?.code || e.message) }; }
  }
}
async function pool(list, n, fn) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

if (!OFFLINE) {
  await pool(rows.filter((r) => isHttp(r.url) && !['placeholder'].includes(r.kind)), 6, async (r) => { r.check = await httpCheck(r.url); });
  const again = rows.filter((r) => r.check && (BROWSER === '--browser=all' || (BROWSER && r.check.verdict !== 'ok')));
  if (BROWSER && again.length) {
    const { chromium } = await import('playwright');
    const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
    const ctx = await b.newContext({ locale: 'vi-VN' });
    for (const r of again) {
      const p = await ctx.newPage();
      try {
        const resp = await p.goto(r.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await p.waitForTimeout(1500);
        const status = resp?.status() ?? 0; const finalUrl = p.url(); const title = (await p.title()).slice(0, 100);
        const v = classify(status, finalUrl, r.url);
        r.browser = { status, finalUrl, title, verdict: v };
      } catch (e) { r.browser = { status: 0, verdict: 'dead', error: e.message.split('\n')[0] }; }
      await p.close();
    }
    await b.close();
  }
}

// ---- định dạng số điện thoại / email (không gọi mạng) ----
for (const r of rows) {
  if (r.kind === 'tel') { const d = r.url.slice(4).replace(/[^\d+]/g, ''); r.check = { verdict: 'unverified', note: /^(0\d{9,10}|\+84\d{9,10})$/.test(d) ? 'định dạng số VN hợp lệ, không kiểm được số có người nghe' : 'định dạng lạ' }; }
  if (r.kind === 'mailto') r.check = { verdict: 'unverified', note: 'không kiểm được hộp thư' };
  if (r.kind === 'meta' && !r.check && OFFLINE) r.check = { verdict: 'unverified' };
}

// ---- in ra ----
const final = (r) => r.browser?.verdict || r.check?.verdict || 'skipped';
const count = {}; for (const r of rows) count[final(r)] = (count[final(r)] || 0) + 1;
const order = { dead: 0, blocked: 1, 'login-wall': 2, ok: 3, unverified: 4, skipped: 5 };
rows.sort((a, c) => order[final(a)] - order[final(c)] || a.kind.localeCompare(c.kind));
for (const r of rows) {
  const c = r.check || {}; const bw = r.browser;
  console.log(`${final(r).padEnd(11)} ${r.kind.padEnd(11)} ${(c.status ?? '').toString().padEnd(4)} ${r.url.length > 110 ? r.url.slice(0, 107) + '...' : r.url}${bw ? `  [Chrome ${bw.status} "${bw.title || ''}"]` : ''}${c.error ? `  (${c.error})` : ''}${c.note ? `  (${c.note})` : ''}`);
  const surfaces = [...new Set(r.refs.map((x) => x.surface))];
  console.log(`            ↳ ${surfaces.join(' | ')}  ← ${r.refs.length} chỗ, vd ${r.refs[0].source}`);
}
console.log(`\nTỔNG ${rows.length} link khác nhau (${items.length} lượt xuất hiện):`, JSON.stringify(count));
const leagueLinks = items.filter((i) => i.surface.startsWith('Trang giải'));
console.log(`Link giải trong seed: ${leagueLinks.length ? leagueLinks.map((i) => i.url).join(', ') : 'chưa giải nào có link (để trống: giao diện ẩn nút)'}`);
fs.mkdirSync(path.dirname(path.join(ROOT, OUT)), { recursive: true });
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify({ at: new Date().toISOString(), count, rows }, null, 1));
console.log(`Bảng kê: ${OUT}`);
process.exit(count.dead ? 1 : 0);
