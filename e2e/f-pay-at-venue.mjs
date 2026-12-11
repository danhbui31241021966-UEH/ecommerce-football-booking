// Trả tại sân (tiền mặt), cả hai vai: khách chọn ở hộp xác nhận (chỉ sân đã bật), đơn chờ chủ sân kể cả sân Xác nhận ngay,
// chủ sân thấy rõ "Trả trực tiếp tại sân" khi duyệt, đồng ý xong không QR/hạn chuyển khoản, "Đã nhận tiền" ghi nhận, bật/tắt ở Cài đặt sân.
import { start, step, save, loginAs, api, U, W, logs, anchor, pickAny, mockNow, dayPlus } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const NOW0 = await anchor(p, '08:00');
const DATE = NOW0.slice(0, 10);
const OWNER = 'chusan1@datsan.local';
const CUSTOMER = 'khach1@datsan.local';
const text = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ');
const noOverflow = async (what) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); must(o <= 1, `${what}: tràn ngang ${o}px`); };
const settle = (sel) => p.waitForSelector(sel, { timeout: 15000 });
const confirmDialog = async () => { await p.click('dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open]')); };

// Sân 1 (Xác nhận ngay) đã bật Trả tại sân trong dữ liệu mẫu; sân 3 (Xác nhận ngay) chưa bật.
const slot1 = await pickAny(p, 1, DATE, '17:00');
const slot3 = await pickAny(p, 3, DATE, '17:00');
must(slot1 && slot3, 'không có giờ trống ở sân 1 và sân 3');
const bookUrl = (venue, s) => `${U}/product-detail?id=${venue}&date=${DATE}&slot=${s.start}&court=${s.court}&book=1`;
let CODE; let ID;

await step(p, 'payvenue', '01-choice-only-at-enabled-venue', async () => {
  await loginAs(p, CUSTOMER);
  await p.goto(bookUrl(3, slot3)); await settle('dialog[open] #do-book');
  must(await p.locator('#dlg-pay').isHidden(), 'sân chưa bật Trả tại sân vẫn hiện lựa chọn cách trả tiền');
  await p.keyboard.press('Escape');
  await p.goto(bookUrl(1, slot1)); await settle('dialog[open] #do-book');
  must(await p.locator('#dlg-pay').isVisible(), 'sân đã bật mà không hiện lựa chọn cách trả tiền');
  must(await p.locator('#dlg-pay input[value=transfer]').isChecked(), 'mặc định phải là chuyển khoản');
  const t0 = await text('dialog[open]');
  must(/Sân được giữ \d+ phút để bạn chuyển khoản/.test(t0) && /Đặt sân ·/.test(t0), 'chọn chuyển khoản: lời nhắc/nút không như đơn thường: ' + t0.slice(0, 300));
  await p.locator('#dlg-pay input[value=venue]').check();
  const t1 = await text('dialog[open]');
  must(/Trả tại sân/.test(t1) && /tiền mặt/.test(t1) && /không cần chuyển khoản/.test(t1) && /Chủ sân cần đồng ý/.test(t1), 'chọn Trả tại sân: thiếu lời nhắc tiền mặt/chờ duyệt: ' + t1.slice(0, 400));
  must(/Gửi yêu cầu ·/.test(t1) && !/Sân được giữ \d+ phút/.test(t1), 'nút/lời nhắc vẫn là của chuyển khoản: ' + t1.slice(0, 400));
  must((await p.locator('dialog[open]').boundingBox()).width <= W + 1, 'hộp xác nhận rộng hơn màn hình');
  return 'sân 3 ẩn lựa chọn; sân 1 hiện, đổi sang Trả tại sân thì đổi lời nhắc và nút';
});

await step(p, 'payvenue', '02-customer-order-pending-no-transfer', async () => {
  await p.click('#do-book');
  await p.waitForURL(/\/booking/); await settle('.booking-code');
  ID = new URL(p.url()).searchParams.get('id');
  CODE = await text('.booking-code');
  const t = await text('#root');
  must(/Trả tại sân/.test(t), 'đơn không có nhãn Trả tại sân');
  must(/tiền mặt/.test(t) && /Không cần chuyển khoản/.test(t), 'thiếu lời nhắc tiền mặt, không cần chuyển khoản: ' + t.slice(0, 300));
  must(/chờ chủ sân đồng ý/i.test(t), 'sân Xác nhận ngay mà đơn Trả tại sân không chờ chủ sân đồng ý: ' + t.slice(0, 300));
  must((await p.locator('.qr-card').count()) === 0, 'đơn Trả tại sân không được có mã QR');
  must(!/chuyển khoản trước/i.test(t), 'đơn Trả tại sân không có hạn chuyển khoản');
  await p.waitForTimeout(900); must((await p.locator('[data-cheer]').count()) === 0, 'đơn còn chờ chủ sân mà đã ăn mừng VÀO!');
  await noOverflow('trang đơn');
  return `${CODE} chờ duyệt, nhãn Trả tại sân, không QR`;
}, { full: true });

await step(p, 'payvenue', '03-owner-sees-cash-at-approval', async () => {
  await loginAs(p, OWNER);
  await p.goto(`${U}/owner-bookings?q=${encodeURIComponent(CODE)}`); await settle('li.bk');
  const row = p.locator(`li.bk[data-id="${ID}"]`);
  const t = (await row.innerText()).replace(/\s+/g, ' ');
  must(/Trả tại sân/.test(t) && /Chờ chủ sân đồng ý/i.test(t), 'dòng danh sách thiếu nhãn Trả tại sân hoặc trạng thái chờ: ' + t);
  await noOverflow('danh sách chủ sân');
  await row.locator('button:has-text("Đồng ý")').click(); await settle('dialog[open]');
  const d = await text('dialog[open]');
  must(/Khách chọn Trả tại sân/.test(d) && /tiền mặt/.test(d) && /không chuyển khoản/.test(d) && /không có mã QR/.test(d), 'hộp Đồng ý không nói rõ tiền mặt, không chuyển khoản: ' + d);
  must(!/mã QR để chuyển/.test(d), 'hộp Đồng ý vẫn nói khách chuyển khoản bằng QR');
  await p.locator('dialog[open]').screenshot({ path: `e2e/out/payvenue-approve-dialog-${W}.png` });
  await confirmDialog();
  await p.waitForFunction(([id]) => /Đã có sân/.test(document.querySelector(`li.bk[data-id="${id}"]`)?.innerText || ''), [ID], { timeout: 15000 });
  const after = (await row.innerText()).replace(/\s+/g, ' ');
  must(/Trả tại sân/.test(after) && /Chưa nhận tiền/.test(after), 'sau đồng ý: thiếu nhãn Trả tại sân / Chưa nhận tiền: ' + after);
  must(!/Chuyển khoản trước/.test(after), 'sau đồng ý vẫn có hạn chuyển khoản: ' + after);
  return after.slice(0, 160);
});

await step(p, 'payvenue', '04-customer-after-approval-cash-no-qr', async () => {
  await loginAs(p, CUSTOMER);
  await p.goto(`${U}/booking?id=${ID}`); await settle('.booking-code');
  // Chủ sân vừa đồng ý: lần đầu khách mở trang đơn thì ăn mừng VÀO! (theo trạng thái confirmed); tải lại thì không bắn lại.
  await p.waitForSelector('[data-cheer]', { timeout: 4000 });
  await p.screenshot({ path: `e2e/out/payvenue-vao-${W}.png` });
  const t = await text('#root');
  must(/Đã có sân/.test(t) && /Trả tại sân/.test(t) && /tiền mặt/.test(t), 'đơn đã duyệt thiếu nhãn/nhắc tiền mặt: ' + t.slice(0, 300));
  must((await p.locator('.qr-card').count()) === 0 && !/chuyển khoản trước/i.test(t) && (await p.locator('#pay-cd').count()) === 0, 'đơn Trả tại sân sau duyệt có QR hoặc đếm ngược chuyển khoản');
  await noOverflow('trang đơn sau duyệt');
  await p.reload(); await settle('.booking-code'); await p.waitForTimeout(900);
  must((await p.locator('[data-cheer]').count()) === 0, 'tải lại trang đơn bắn lại VÀO!');
  await p.goto(`${U}/my-bookings`); await settle('.booking-item');
  const card = (await p.locator('.booking-item', { hasText: CODE }).first().innerText()).replace(/\s+/g, ' ');
  must(/Trả tại sân/.test(card) && !/Xem mã QR chuyển khoản/.test(card), 'danh sách đơn của khách: ' + card);
  await noOverflow('danh sách đơn của khách');
  return card.slice(0, 160);
});

await step(p, 'payvenue', '05-owner-records-cash', async () => {
  await loginAs(p, OWNER);
  await p.goto(`${U}/owner-bookings?q=${encodeURIComponent(CODE)}`); await settle(`li.bk[data-id="${ID}"]`);
  await p.locator(`li.bk[data-id="${ID}"] button:has-text("Đã nhận tiền")`).click(); await settle('dialog[open]');
  const d = await text('dialog[open]');
  must(/tiền mặt/.test(d), 'hộp Đã nhận tiền không nói tiền mặt: ' + d);
  await confirmDialog();
  // Nút "Đã nhận tiền" biến mất và nhãn tình trạng đổi từ "Chưa nhận tiền" sang "Đã nhận tiền".
  await p.waitForFunction(([id]) => { const el = document.querySelector(`li.bk[data-id="${id}"]`); return !!el && !el.querySelector('[data-act=paid]') && !/Chưa nhận tiền/.test(el.innerText); }, [ID], { timeout: 15000 });
  const row = (await p.locator(`li.bk[data-id="${ID}"]`).innerText()).replace(/\s+/g, ' ');
  must(/Trả tại sân/.test(row), 'mất nhãn Trả tại sân sau khi ghi nhận tiền: ' + row);
  await loginAs(p, CUSTOMER);
  const b2 = await api(p, `a=>a.booking(${ID})`);
  must(b2.payMethod === 'venue' && b2.paymentStatus === 'paid' && b2.paidVia === 'owner' && b2.status === 'confirmed' && b2.expiresAt == null, 'dữ liệu đơn sau ghi nhận: ' + JSON.stringify({ m: b2.payMethod, p: b2.paymentStatus, v: b2.paidVia, s: b2.status, e: b2.expiresAt }));
  const hist = (b2.history || []).map((h) => h.action).join(',');
  must(/create,approve,paid/.test(hist), 'nhật ký thiếu create/approve/paid: ' + hist);
  return row.slice(0, 120);
});

await step(p, 'payvenue', '06-settings-toggle-controls-customer-choice', async () => {
  await loginAs(p, OWNER);
  await p.goto(`${U}/owner-settings`); await settle('details[data-key="mode"]');
  await p.click('details[data-key="mode"] summary');
  const box = p.locator('details[data-key="mode"] input[name=allowPayAtVenue]');
  must(await box.isChecked(), 'sân 1 đã bật trong dữ liệu mẫu nhưng ô Cho khách chọn Trả tại sân không tick');
  const label = await text('details[data-key="mode"] .choice-list');
  must(/Đơn chọn cách này luôn chờ bạn đồng ý/.test(label) && /Tắt đi thì các đơn đã đặt vẫn giữ nguyên/.test(label), 'thiếu giải thích: ' + label);
  await noOverflow('Cài đặt sân');
  await p.screenshot({ path: `e2e/out/payvenue-settings-${W}.png`, fullPage: true });
  await box.uncheck();
  await p.click('details[data-key="mode"] button[type=submit]');
  await p.waitForFunction(() => /chỉ chuyển khoản/.test(document.querySelector('details[data-key="mode"] .sum')?.textContent || ''), null, { timeout: 15000 });
  await loginAs(p, CUSTOMER);
  const slot = await pickAny(p, 1, DATE, '19:00');
  await p.goto(bookUrl(1, slot)); await settle('dialog[open] #do-book');
  must(await p.locator('#dlg-pay').isHidden(), 'đã tắt Trả tại sân mà khách vẫn thấy lựa chọn');
  const rej = await p.evaluate(async ([c, d, s]) => { const { api } = await import('/js/api.js'); try { await api.createBooking({ courtId: c, date: d, start: s, payMethod: 'venue' }); return { ok: true }; } catch (e) { return { ok: false, status: e.status }; } }, [slot.court, DATE, slot.start]);
  must(!rej.ok && rej.status === 409, 'đặt payMethod=venue ở sân đã tắt phải bị 409: ' + JSON.stringify(rej));
  const old = await api(p, `a=>a.booking(${ID})`);
  must(old.payMethod === 'venue' && old.status === 'confirmed', 'tắt Trả tại sân không được đổi đơn đã đặt');
  // Bật lại để các bước sau và flow khác thấy đúng dữ liệu mẫu.
  await loginAs(p, OWNER);
  await p.goto(`${U}/owner-settings`); await settle('details[data-key="mode"]');
  await p.click('details[data-key="mode"] summary');
  await p.locator('details[data-key="mode"] input[name=allowPayAtVenue]').check();
  await p.click('details[data-key="mode"] button[type=submit]');
  await p.waitForFunction(() => /có Trả tại sân/.test(document.querySelector('details[data-key="mode"] .sum')?.textContent || ''), null, { timeout: 15000 });
  return 'tắt: khách không còn thấy lựa chọn, API 409, đơn cũ giữ nguyên; bật lại';
}, { shot: false });

save();
await b.close();
if (logs.length) console.log('LOGS', logs.join('\n'));
