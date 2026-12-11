// Màn 5: chi tiết booking, QR chuyển khoản, hạn đồng ý, hủy kèm số tiền trả lại, lịch sử.
import { api } from '/js/api.js';
import { getUser, mountShell, toast } from '/js/ui/shell.js';
import { $, countdown, decorate, esc, paymentBadge, payMethodBadge, payStateBadges, policyStepsHtml, qrHtml, redirectToLogin, statusBadge } from '/js/ui/page.js';
import { matchLabel, partsHtml } from '/js/ui/match.js';
import { cheerIfNew } from '/js/ui/cheer.js';
import { dayLabel, mmss, money, refundFor, REFUND_LABEL, STATUS_LABEL, secondsLeft, shortTs, timeOf, vnToMs, msToVn } from '/js/ui/format.js';

const id = Number(new URLSearchParams(location.search).get('id'));
let b;
let meta;
let match = null;

// "(mô phỏng)" chỉ có khi đang chạy công cụ mô phỏng; với SePay thật thì không.
const SIM = api.proto ? ' (mô phỏng)' : '';
const ACTION = {
  create: 'Khách đặt sân', approve: 'Chủ sân đồng ý', reject: 'Chủ sân từ chối', cancel: 'Hủy đặt sân', expire: 'Quá hạn giữ chỗ',
  paid: 'Ghi nhận đã chuyển khoản', bank_paid: `Ngân hàng báo đã nhận tiền${SIM}`, bank_unmatched: 'Ngân hàng báo tiền nhưng chưa khớp đơn', bank_resolved: 'Chủ sân đã xử lý khoản tiền lệch', refund: 'Ghi nhận đã trả lại tiền', attendance: 'Ghi nhận đã đá hoặc bùng',
  match_part_paid: 'Đã nhận tiền của một đội', match_join: 'Có đội vào kèo', match_release: 'Đội vào kèo đã rút', match_confirm: 'Đủ hai đội, chốt sân', match_expire: 'Quá hạn, kèo không đủ đội', match_cancel: 'Hủy kèo', phone_create: 'Chủ sân thêm lịch đặt qua điện thoại', phone_update: 'Chủ sân sửa lịch đặt qua điện thoại', match_report: 'Đội báo kết quả', match_result: 'Chốt kết quả kèo', match_result_dispute: 'Cần chủ sân chốt kết quả', match_topup: 'Đội thắng đã nhận phần chênh', offer_accept: 'Đặt theo báo giá của sân',
  transfer_open: 'Đăng pass sân', transfer_withdraw: 'Rút đăng pass', transfer_claim: 'Có đội nhận pass', transfer_release: 'Mở lại đăng pass',
  transfer_reject: 'Chủ sân từ chối đội nhận', transfer_expire: 'Quá hạn pass', transfer_done: 'Đã pass cho đội khác',
};
const bankFields = (prefix, hint) => `<fieldset class="field bank-fields"><legend>Tài khoản nhận lại tiền</legend>
  <div class="field"><label for="${prefix}-bin">Ngân hàng</label><select class="select" id="${prefix}-bin" name="bin"><option value="">Chọn ngân hàng</option>${meta.banks.map((x) => `<option value="${esc(x.bin)}">${esc(x.name)}</option>`).join('')}</select></div>
  <div class="field"><label for="${prefix}-acc">Số tài khoản</label><input class="input" id="${prefix}-acc" name="account" inputmode="numeric" autocomplete="off"></div>
  <div class="field"><label for="${prefix}-name">Tên chủ tài khoản</label><input class="input" id="${prefix}-name" name="accountName" autocomplete="off"></div>
  <span class="hint">${hint}</span></fieldset>`;
const bankOf = (prefix) => ({ bin: $(`${prefix}-bin`).value, account: $(`${prefix}-acc`).value.trim(), accountName: $(`${prefix}-name`).value.trim() });
const bankLine = (x) => `<b>${esc(x.bankName)} · ${esc(x.account)} · ${esc(x.accountName)}</b>`;
let editingRefundBank = false;
// Chủ sân chuyển tiền bằng tay nên cần biết chuyển về đâu: hiện tài khoản đã nhập, hoặc ô nhập nếu chưa có (chủ sân/admin hủy, pass).
function refundBankBox() {
  if (b.refundStatus !== 'pending') return b.refundBank ? `<p style="margin-top:6px">Đã chuyển về ${bankLine(b.refundBank)}.</p>` : '';
  if (b.refundBank && !editingRefundBank) return `<p style="margin-top:6px">Chủ sân sẽ chuyển về ${bankLine(b.refundBank)}. <button type="button" class="btn btn-ghost btn-sm" id="refund-bank-edit">Sửa</button></p>`;
  return `<form id="refund-bank-form" class="stack" style="margin-top:8px">${bankFields('rf', 'Chủ sân chỉ chuyển lại tiền vào tài khoản này.')}<p class="dlg-error" id="refund-bank-error" role="alert" hidden></p><div class="row"><button type="submit" class="btn btn-lime btn-sm">Lưu tài khoản</button></div></form>`;
}
const BY = { customer: 'bạn', owner: 'chủ sân', admin: 'quản trị viên' };

const at = (ts) => `${timeOf(ts)} ${dayLabel(ts.slice(0, 10))}`;
const claimed = () => b.transfer?.status === 'claimed';
const canCancel = () => !b.match && ['pending', 'confirmed'].includes(b.status) && secondsLeft(b.startAt, meta.now) > 0 && !claimed();

const policyHtml = () => `<div class="policy">${policyStepsHtml(b.startAt, meta.now, b.paymentStatus === 'paid', b.payMethod === 'venue')}</div>`;

function refundNote() {
  if (b.match) return '';
  if (b.status === 'transferred') {
    const done = b.refundStatus === 'done';
    return `<div class="refund-box"><b>${done ? 'Đã trả lại' : 'Chưa trả lại'}</b> · tiền bạn được nhận lại <b class="num">${money(b.refundAmount)}</b>. ${done ? 'Chủ sân đã chuyển lại tiền cho bạn.' : 'Sân đã sang đội khác, nhưng chủ sân chưa chuyển lại tiền cho bạn. Chuyển xong, chủ sân sẽ ghi nhận ở đây.'}${refundBankBox()}</div>`;
  }
  if (b.status !== 'cancelled' && b.status !== 'rejected' && b.status !== 'expired') return '';
  if (b.paymentStatus !== 'paid') return `<div class="refund-box">Bạn chưa ${b.payMethod === 'venue' ? 'trả tiền' : 'chuyển khoản'} nên không có tiền để trả lại.</div>`;
  return `<div class="refund-box"><b>${REFUND_LABEL[b.refundStatus] || ''}</b> · trả lại ${b.refundPercent}% = <b class="num">${money(b.refundAmount)}</b>. ${b.refundStatus === 'done' ? 'Chủ sân đã chuyển lại tiền cho bạn.' : 'Chủ sân sẽ chuyển lại tiền cho bạn.'}${refundBankBox()}</div>`;
}

// Pass sân: chỉ lịch đặt đã xác nhận và đã chuyển khoản, đăng trước giờ đá transferCloseMinutes phút.
function matchBox() {
  if (!b.match || !match) return '';
  const [label, cls] = matchLabel(match);
  const rf = match.yourPart?.refund ? `<div class="refund-box"><b>${match.yourPart.refund.status === 'done' ? 'Đã trả lại' : 'Chưa trả lại'}</b> · tiền đội bạn được nhận lại <b class="num">${money(match.yourPart.refund.amount)}</b>.</div>` : '';
  return `<div class="card card-pad stack"><div class="row"><h2 class="h3">Ghép kèo</h2><span class="spacer"></span><span class="badge badge-${cls}">${label}</span></div>${partsHtml(match)}${rf}<div class="row"><a class="btn btn-sm" href="/match.html?id=${match.id}">Mở trang kèo</a></div></div>`;
}

function transferBox() {
  if (b.match) return '';
  const t = b.transfer;
  if (b.status === 'transferred') return `<div class="card card-pad stack"><h2 class="h3">Đã pass cho đội khác</h2><p class="muted" style="font-size:var(--fs-sm)">Sân này đã sang đội khác, không còn là của bạn. Tiền bạn được nhận lại do chủ sân chuyển, xem ở khung phía trên.</p></div>`;
  if (b.status !== 'confirmed') return '';
  if (b.payMethod === 'venue') return `<div class="card card-pad stack"><h2 class="h3">Pass sân</h2><p class="muted" style="font-size:var(--fs-sm)">Sân đặt theo cách trả tại sân không pass được. Bận không đá được thì hủy trên trang này.</p></div>`;
  if (t && ['open', 'claimed'].includes(t.status)) {
    const lines = t.status === 'claimed'
      ? `<div class="notice warn" role="status"><div><b>Đã có đội nhận.</b> Đang chờ chủ sân xác nhận đã nhận tiền của đội đó (còn <span id="tr-cd"></span>). Lúc này sân vẫn là của bạn, nhưng bạn chưa hủy hay rút được.</div></div>`
      : `<div class="notice" role="status"><div><b>Đang đăng pass ${money(t.askPrice)}</b> (giá bạn đã trả ${money(b.price)}). Đội khác nhận được đến ${timeOf(t.closesAt)}. Không ai nhận thì sân vẫn là của bạn.</div></div>`;
    return `<div class="card card-pad stack"><h2 class="h3">Pass sân</h2>${lines}<div class="row"><a class="btn btn-sm" href="/transfer.html?id=${t.id}">Xem trang pass</a>${t.status === 'open' ? '<button type="button" class="btn btn-sm btn-ghost" id="withdraw-transfer">Rút đăng pass</button>' : ''}</div></div>`;
  }
  const closes = secondsLeft(b.startAt, meta.now) - meta.transferCloseMinutes * 60;
  if (b.paymentStatus !== 'paid') return `<div class="card card-pad stack"><h2 class="h3">Pass sân</h2><p class="muted" style="font-size:var(--fs-sm)">Chỉ pass được sân đã chuyển khoản. Tiền bạn được nhận lại lấy từ tiền đội nhận trả.</p></div>`;
  if (closes <= 0) return `<div class="card card-pad stack"><h2 class="h3">Pass sân</h2><p class="muted" style="font-size:var(--fs-sm)">Đã hết thời gian pass sân (phải đăng trước giờ đá ${meta.transferCloseMinutes} phút).</p></div>`;
  return `<form class="card card-pad stack" id="transfer-form">
    <h2 class="h3">Bận không đá được? Pass lại</h2>
    <p class="muted" style="font-size:var(--fs-sm)">Đội khác nhận sân và chuyển khoản cho chủ sân. Chủ sân ghi nhận xong, sân sang tên họ, bạn không bị tính hủy sát giờ hay bùng sân. Bạn nhận lại đúng số tiền đội đó trả.</p>
    <div class="field"><label for="ask-price">Giá pass (không vượt ${money(b.price)})</label><input class="input num" id="ask-price" type="number" inputmode="numeric" min="1000" max="${b.price}" step="1000" value="${b.price}" required></div>
    <p class="dlg-error" id="transfer-error" role="alert" hidden></p>
    <div class="row"><button type="submit" class="btn btn-primary">Đăng pass</button><span class="muted" style="font-size:var(--fs-sm)">Hạn nhận: trước ${timeOf(msToVn(vnToMs(b.startAt) - meta.transferCloseMinutes * 60000))}</span></div>
  </form>`;
}

function render() {
  const awaitingPayNow = b.status === 'confirmed' && b.paymentStatus === 'unpaid' && !!b.expiresAt;
  const hasQr = !!b.paymentQr && !(awaitingPayNow && secondsLeft(b.expiresAt, meta.now) <= 0); // quá hạn chuyển khoản thì không còn QR để chuyển
  const pendingReason = b.history.find((h) => h.action === 'create')?.note || '';
  const pending = b.status === 'pending';
  const awaitingPay = b.status === 'confirmed' && b.paymentStatus === 'unpaid' && !!b.expiresAt; // R3: hạn chuyển khoản
  const priceRows = b.discountPercent
    ? `<div><dt>Giá thường</dt><dd class="num price-old">${money(b.basePrice)}</dd></div><div><dt>Giảm giờ chót</dt><dd class="num" style="color:var(--sale-text)">-${money(b.basePrice - b.price)} (${b.discountPercent}%)</dd></div>`
    : '';
  const offerRow = b.fromOffer ? `<div><dt>Nguồn giá</dt><dd>Sân báo giá cho bạn${b.basePrice > b.price ? ` (giá thường ${money(b.basePrice)})` : ''}</dd></div>` : '';
  const cancelInfo = ['cancelled', 'rejected', 'expired'].includes(b.status)
    ? `<div><dt>${b.status === 'cancelled' ? 'Hủy bởi' : 'Kết thúc'}</dt><dd>${b.status === 'cancelled' ? BY[b.cancelledBy] || '' : STATUS_TEXT(b.status)}${b.cancelReason ? ` · ${esc(b.cancelReason)}` : ''}</dd></div>`
    : '';
  $('root').innerHTML = `
    <p class="crumb"><a href="/my-bookings.html">Lịch đặt của tôi</a> / ${esc(b.code)}</p>
    <div class="booking-layout${hasQr ? ' has-side' : ''}" style="margin-top:var(--sp-3)">
      <div class="area-sum">
        <div class="card card-pad stack">
          <div class="row"><h1 class="booking-code">${esc(b.code)}</h1><span class="spacer"></span>${b.status === 'confirmed' && b.paymentStatus === 'unpaid' && b.expiresAt ? `<span class="badge badge-confirmed">Đang giữ sân · chuyển khoản trước ${timeOf(b.expiresAt)}</span>` : b.status === 'confirmed' && b.paymentStatus === 'unpaid' ? `<span class="badge badge-confirmed">${b.payMethod === 'venue' ? 'Đã có sân' : 'Đã có sân · chưa chuyển khoản'}</span>` : b.status === 'confirmed' && b.paymentStatus === 'paid' ? '<span class="badge badge-confirmed">Đã có sân</span>' : statusBadge(b.status)}${b.status === 'pending' || b.status === 'confirmed' ? payStateBadges(b) : b.payMethod === 'venue' ? payMethodBadge(b) : paymentBadge(b.paymentStatus)}</div>
          ${pending ? `<div class="notice warn" role="status"><div><span class="countdown" id="cd"></span></div></div>${pendingReason ? `<p class="muted" style="font-size:var(--fs-sm)">${esc(pendingReason)}</p>` : ''}` : ''}
          ${awaitingPay ? `<div class="notice warn" role="status"><div><span class="countdown" id="pay-cd"></span></div></div>` : ''}
          ${b.payMethod === 'venue' && (pending || (b.status === 'confirmed' && b.paymentStatus === 'unpaid')) ? `<div class="notice" role="status"><div><b>Trả tại sân.</b> Bạn trả <b class="num">${money(b.price)}</b> tiền mặt khi đến sân${pending ? ' (sau khi chủ sân đồng ý)' : ''}. Không cần chuyển khoản, không có mã QR.</div></div>` : ''}
          ${b.status === 'confirmed' && b.paymentStatus === 'unpaid' && !hasQr && b.payMethod !== 'venue' ? '<div class="notice">Đã có sân · chưa chuyển khoản. Sân này chưa có mã QR, hãy liên hệ chủ sân để biết cách chuyển khoản.</div>' : ''}
          ${b.status === 'confirmed' && b.paymentStatus === 'paid' ? `<div class="notice" role="status">${b.paidVia === 'bank' ? `Ngân hàng báo đã nhận tiền${SIM}. Hẹn gặp bạn trên sân.` : 'Chủ sân đã nhận tiền. Hẹn gặp bạn trên sân.'}</div>` : ''}
          <dl class="kv">
            <div><dt>Sân</dt><dd><a href="/product-detail.html?id=${b.venueId}">${esc(b.venueName)}</a> · ${esc(b.courtName)} (sân ${b.fieldType})</dd></div>
            <div><dt>Thời gian</dt><dd class="num">${timeOf(b.startAt)}–${timeOf(b.endAt)}, ${dayLabel(b.startAt.slice(0, 10))}</dd></div>
            ${priceRows}${offerRow}
            <div class="total"><dt>Tổng</dt><dd class="num">${money(b.price)}</dd></div>
            ${b.customerNote ? `<div><dt>Ghi chú</dt><dd>${esc(b.customerNote)}</dd></div>` : ''}
            ${cancelInfo}
          </dl>
          ${refundNote()}
        </div>
      </div>
      ${hasQr ? qrHtml(b.paymentQr) : ''}
      <div class="stack area-rest">
        ${matchBox()}
        ${transferBox()}
        ${canCancel() ? `<div class="card card-pad stack">
          <h2 class="h3">Chính sách hủy</h2>
          ${policyHtml()}
          ${b.rulesSnapshot ? `<h2 class="h3" style="margin-top:var(--sp-4)">Nội quy sân</h2><p class="muted" style="font-size:var(--fs-sm)">${esc(b.rulesSnapshot)}</p>` : ''}
          <div class="row"><button type="button" class="btn btn-danger" id="open-cancel">Hủy đặt sân</button></div>
        </div>` : ''}
        <div class="card card-pad">
          <h2 class="h3" style="margin-bottom:var(--sp-2)">Lịch sử trạng thái</h2>
          <ul class="history">${b.history
            .map((h) => `<li><time>${shortTs(h.createdAt)}</time><span><b>${esc(h.action === 'paid' && b.payMethod === 'venue' ? 'Ghi nhận đã nhận tiền mặt' : ACTION[h.action] || h.action)}</b>${h.toStatus ? ` → ${esc(STATUS_TEXT(h.toStatus))}` : ''}<small>${esc(h.actorName || '')}${h.note ? ` · ${esc(h.note)}` : ''}</small></span></li>`)
            .join('')}</ul>
        </div>
      </div>
    </div>`;
  document.title = `${b.code} – GGO`;
  decorate();
  if (claimed()) countdown($('tr-cd'), secondsLeft(b.transfer.claimExpiresAt, meta.now), (n) => (n > 0 ? mmss(n) : 'hết hạn'), load);
  if (awaitingPay) {
    const by = timeOf(b.expiresAt);
    countdown($('pay-cd'), secondsLeft(b.expiresAt, meta.now), (n) => (n > 0 ? `Chuyển khoản trước ${by} (còn ${mmss(n)}), quá giờ đơn tự hết hạn.` : `Đã quá giờ chuyển khoản (${by}), đơn hết hạn.`), load);
  }
  if (pending) {
    countdown($('cd'), secondsLeft(b.expiresAt, meta.now), (n) => (n > 0 ? `Chờ chủ sân đồng ý · còn ${mmss(n)}` : 'Đã hết thời gian chờ chủ sân đồng ý'), load);
  }
}
const STATUS_TEXT = (s) => STATUS_LABEL[s] || s;

function openCancel() {
  const paid = b.paymentStatus === 'paid';
  const r = refundFor({ startAt: b.startAt, price: b.price, paid }, meta.now);
  const late = r.hoursLeft < 12;
  const left = `Còn <b>${r.hoursLeft >= 1 ? `${Math.floor(r.hoursLeft)} giờ` : 'dưới 1 giờ'}</b> tới giờ đá`;
  const tier = r.percent === 100 ? 'từ 24 giờ trở lên' : r.percent === 50 ? 'từ 12 đến dưới 24 giờ' : 'dưới 12 giờ';
  $('cancel-refund').innerHTML = `${paid
    ? `<p>${left} (${tier}) nên được trả lại <b>${r.percent}%</b>. Mốc này tính theo thời gian còn lại tới giờ đá, không tính từ lúc đặt.</p>
    <p style="margin-top:6px">Bạn đã ${b.payMethod === 'venue' ? 'trả tiền mặt' : 'chuyển khoản'} ${money(b.price)}, tiền trả lại là <b class="num">${money(r.amount)}</b>.</p>`
    : `<p><b>Hủy miễn phí.</b> Bạn chưa ${b.payMethod === 'venue' ? 'trả tiền' : 'chuyển khoản'} nên không mất tiền.</p>`}
    ${late ? '<p style="margin-top:6px">Hủy khi còn dưới 12 giờ bị tính là <b>hủy sát giờ</b>. Hủy sát giờ hoặc bùng sân 2 lần trong 60 ngày thì lần đặt sau phải chờ chủ sân đồng ý.</p>' : ''}`;
  $('cancel-bank').innerHTML = r.amount > 0 ? bankFields('cb', `Chủ sân sẽ chuyển ${money(r.amount)} vào tài khoản này, nên hãy nhập đúng. Bạn có thể sửa lại sau trên trang này.`) : '';
  $('cancel-error').hidden = true;
  $('do-cancel').disabled = false;
  $('cancel-dialog').showModal();
}

async function doCancel() {
  $('do-cancel').disabled = true;
  try {
    b = await api.cancelBooking(id, $('cancel-reason').value.trim(), $('cancel-bank').firstElementChild ? bankOf('cb') : undefined);
    $('cancel-dialog').close();
    meta = await api.meta();
    render();
    toast(b.refundAmount ? `Đã hủy đặt sân. Bạn được trả lại ${b.refundPercent}% = ${money(b.refundAmount)}.` : 'Đã hủy đặt sân.');
  } catch (e) {
    $('cancel-error').textContent = e.message;
    $('cancel-error').hidden = false;
    $('do-cancel').disabled = false;
  }
}

async function load() {
  try {
    [meta, b] = await Promise.all([api.meta(), api.booking(id)]);
    match = b.match && getUser()?.role === 'customer' ? await api.match(b.match.id).catch(() => null) : null;
    render();
    cheerIfNew(b, meta.now, getUser()?.role);
  } catch (e) {
    $('root').innerHTML = `<div class="card empty"><div class="art" data-icon="info"></div><p><b style="color:var(--text)">${e.status === 404 ? 'Không tìm thấy lịch đặt' : 'Không tải được lịch đặt'}</b><br>${esc(e.message)}</p><a class="btn btn-lime" href="/my-bookings.html">Lịch đặt của tôi</a></div>`;
    decorate();
  }
}

document.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    await navigator.clipboard?.writeText(copy.dataset.copy).catch(() => {});
    toast(`Đã sao chép ${copy.dataset.copy}`);
  }
  if (e.target.closest('#open-cancel')) openCancel();
  if (e.target.closest('#refund-bank-edit')) {
    editingRefundBank = true;
    render();
  }
  if (e.target.closest('#withdraw-transfer')) {
    try {
      await api.withdrawTransfer(b.transfer.id);
      toast('Đã rút đăng pass.');
      await load();
    } catch (err) {
      toast(err.message, { error: true });
    }
  }
  if (e.target.closest('[data-close]')) $('cancel-dialog').close();
});
$('do-cancel').addEventListener('click', doCancel);
document.addEventListener('submit', async (e) => {
  if (e.target.id === 'refund-bank-form') {
    e.preventDefault();
    try {
      b = await api.setRefundBank(id, bankOf('rf'));
      editingRefundBank = false;
      render();
      toast('Đã lưu tài khoản nhận lại tiền.');
    } catch (err) {
      $('refund-bank-error').textContent = err.message;
      $('refund-bank-error').hidden = false;
    }
    return;
  }
  if (e.target.id !== 'transfer-form') return;
  e.preventDefault();
  try {
    await api.offerTransfer(id, { askPrice: Number($('ask-price').value) });
    toast('Đã đăng pass. Bạn sẽ được báo khi có đội nhận.');
    await load();
  } catch (err) {
    $('transfer-error').textContent = err.message;
    $('transfer-error').hidden = false;
  }
});

await mountShell();
if (!getUser()) redirectToLogin();
else await load();
