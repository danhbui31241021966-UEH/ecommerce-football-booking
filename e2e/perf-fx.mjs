// Đo hiệu ứng: node e2e/perf-fx.mjs <khổ> <nhãn> [lần]. Tải trang chủ (DCL, load, FCP, LCP, CLS) có giảm tốc CPU, và độ mượt của pháo giấy (khoảng cách giữa các khung hình).
// Kết quả: e2e/out/fx/perf-<nhãn>-<khổ>.json. Chạy trên mock (U), cùng máy, cùng cách đo trước/sau.
import { chromium } from 'playwright';
import fs from 'node:fs';
const U = process.env.U || 'http://127.0.0.1:4108';
const W = Number(process.argv[2] || 390), tag = process.argv[3] || 'x', N = Number(process.argv[4] || 9);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctxOf = () => b.newContext({ viewport: { width: W, height: W > 600 ? 860 : 844 }, isMobile: W < 600, hasTouch: W < 600 });
const out = { W, tag, N, load: {}, burst: {} };
// 1. tải trang chủ
for (const rate of [1, 4]) {
  const rows = [];
  for (let i = 0; i < N; i++) {
    const c = await ctxOf(); const p = await c.newPage();
    const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await p.addInitScript(() => { window.__cls = 0; window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
    await p.goto(U + '/', { waitUntil: 'load' }); await p.waitForSelector('#f-date option', { state: 'attached', timeout: 20000 }); await p.waitForTimeout(1500);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp?.startTime ?? 0, lcp: window.__lcp, cls: window.__cls }; });
    rows.push(m); await c.close();
  }
  out.load[`cpu${rate}x`] = Object.fromEntries(['dcl', 'load', 'fcp', 'lcp', 'cls'].map((k) => [k, +med(rows.map((r) => r[k])).toFixed(4)]));
}
// 2. pháo giấy: khoảng cách giữa các khung hình trong 2,2s sau khi VÀO! hiện, CPU giảm tốc 6x; đối chứng = cùng khoảng thời gian trên trang đơn không có pháo
let extra = [];
async function frames(rate, withCheer) {
  const c = await ctxOf(); const p = await c.newPage();
  const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.goto(U + '/'); await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.proto.resetDemo(); });
  await p.goto(U + '/login'); await p.fill('input[name=identifier]', 'khach2@datsan.local'); await p.fill('input[name=password]', 'Matkhau@123');
  await Promise.all([p.waitForURL((u) => !u.pathname.includes('login')), p.click('button[type=submit]')]); await p.waitForLoadState('networkidle');
  const id = await p.evaluate(async (wc) => { const { api } = await import('/js/api.js'); const day = new Date(Date.now() + 7 * 3600000 + 86400000).toISOString().slice(0, 10); const sc = await api.schedule(wc ? 1 : 2, day);
    for (const ct of sc.courts) for (const s of ct.slots) if (s.start >= '06:00' && s.status === 'available') return (await api.createBooking({ courtId: ct.id, date: day, start: s.start, note: '' })).id; }, withCheer);
  await p.addInitScript(() => { window.__dt = []; let last = 0; const tick = (t) => { if (window.__on) { if (last) window.__dt.push(t - last); last = t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await p.goto(`${U}/booking?id=${id}`); await p.waitForSelector('.booking-code');
  if (withCheer) await p.waitForSelector('[data-cheer]', { timeout: 8000 });
  await cdp.send('Performance.enable'); const mm = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const browser = b; await browser.startTracing(p, { categories: ['disabled-by-default-devtools.timeline.frame', 'cc', 'viz'] });
  const m0 = await mm();
  await p.evaluate(() => { window.__dt = []; window.__on = true; }); await p.waitForTimeout(2200);
  const m1 = await mm(); const dt = await p.evaluate(() => window.__dt);
  const trace = JSON.parse((await browser.stopTracing()).toString());
  const draws = trace.traceEvents.filter((e) => e.name === 'DrawFrame' || e.name === 'Display::DrawAndSwap').length;
  extra.push({ task: (m1.TaskDuration - m0.TaskDuration) * 1000, script: (m1.ScriptDuration - m0.ScriptDuration) * 1000, layout: (m1.LayoutDuration - m0.LayoutDuration) * 1000, style: (m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000, draws });
  await c.close(); return dt;
}
for (const rate of process.env.SKIP_BURST ? [] : [1, 6, 20]) for (const withCheer of [false, true]) {
  extra = []; const all = []; for (let i = 0; i < 4; i++) all.push(...await frames(rate, withCheer));
  const sum = (k) => +med(extra.map((e) => e[k])).toFixed(1);
  out.burst[`cpu${rate}x_${withCheer ? 'cheer' : 'control'}`] = { mainThreadMs: sum('task'), scriptMs: sum('script'), layoutMs: sum('layout'), styleMs: sum('style'), drawFramesIn2_2s: sum('draws'), frames: all.length, p50: +pct(all, 0.5).toFixed(1), p95: +pct(all, 0.95).toFixed(1), max: +Math.max(...all).toFixed(1), over33: all.filter((x) => x > 33.4).length, over50: all.filter((x) => x > 50).length };
}
fs.mkdirSync('e2e/out/fx', { recursive: true });
fs.writeFileSync(`e2e/out/fx/perf-${tag}-${W}.json`, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
await b.close();
