// Màn 13 – Quản lý lịch đặt: lọc theo trạng thái / ngày / từ khóa, đồng ý, thu tiền, trả lại tiền, đã đá / bùng.
import {
  $, esc, todayStr, initPage, loadVenues, venueSelect, errorBox, bookingRow, withDetail,
  tickCountdowns, wireActions, api, dm, syncClock, mountViewSwitch, rememberVenue,
} from './common.js';
import { truncatedText } from '/js/ui/page.js';
import { transferRow, matchRow, wireTasks } from './tasks.js';

const content = $('#content');
let venues = [];
let venueId;
let all = [];
let cut = ''; // câu báo danh sách đang bị cắt ở 200 đơn mới nhất; rỗng khi đủ
let loadedDate = ''; // ngày đã gửi lên server ở lần tải gần nhất
let transfers = [];
let matches = [];
const q = new URLSearchParams(location.search);
const state = { status: q.get('status') || 'all', date: q.get('date') || '', text: q.get('q') || '', id: Number(q.get('id')) || 0 };

const CHIPS = [
  ['all', 'Tất cả', () => true],
  ['pending', 'Chờ chủ sân đồng ý', (b) => b.status === 'pending'],
  ['confirmed', 'Đã có sân', (b) => b.status === 'confirmed'],
  ['unpaid', 'Chưa nhận tiền', (b) => ['confirmed', 'completed'].includes(b.status) && b.paymentStatus === 'unpaid'],
  ['refund', 'Chờ trả lại tiền', (b) => b.refundStatus === 'pending'],
  ['completed', 'Đã đá', (b) => b.status === 'completed'],
  ['no_show', 'Bùng sân', (b) => b.status === 'no_show'],
  ['matching', 'Đang tìm đội đá cùng', (b) => b.status === 'matching'],
  ['transferred', 'Đã pass', (b) => b.status === 'transferred'],
  ['closed', 'Đã hủy / bị từ chối / quá hạn', (b) => ['cancelled', 'rejected', 'expired'].includes(b.status)],
];

const norm = (s) => String(s ?? '').toLowerCase();
const matchText = (b) => {
  const t = norm(state.text).trim();
  return !t || [b.code, b.customerName, b.customerPhone, b.courtName].some((f) => norm(f).includes(t));
};
const baseFiltered = () => all.filter((b) => (!state.id || b.id === state.id) && (!state.date || b.startAt.startsWith(state.date)) && matchText(b));

function syncUrl() {
  const p = new URLSearchParams();
  if (state.status !== 'all') p.set('status', state.status);
  if (state.date) p.set('date', state.date);
  if (state.text) p.set('q', state.text);
  if (state.id) p.set('id', state.id);
  history.replaceState(null, '', p.size ? `?${p}` : location.pathname);
}

function render() {
  // Liên kết tới một lịch đặt không thuộc sân đang xem (của sân khác, hoặc không có): chỉ nói không tìm thấy, không hiện danh sách khác.
  if (state.id && !all.some((b) => b.id === state.id)) {
    content.innerHTML = `<div class="empty"><p>Không tìm thấy lịch đặt này trong sân bạn đang xem.</p><button class="btn btn-primary" type="button" data-clear-id>Xem tất cả lịch đặt</button></div>`;
    return;
  }
  const base = baseFiltered();
  const pick = CHIPS.find((c) => c[0] === state.status) || CHIPS[0];
  const rows = base.filter(pick[2]).sort((a, b) => {
    const pa = a.status === 'pending';
    const pb = b.status === 'pending';
    if (pa !== pb) return pa ? -1 : 1;
    return pa ? a.expiresAt.localeCompare(b.expiresAt) : b.startAt.localeCompare(a.startAt);
  });
  const today = todayStr();
  content.innerHTML = `
    <div class="filters">
      <div class="chips status-chips" role="group" aria-label="Lọc theo trạng thái">${CHIPS.map(
        ([k, label, fn]) => `<button class="chip" type="button" data-status="${k}" aria-pressed="${state.status === k}">${label}<span class="n">${base.filter(fn).length}</span></button>`,
      ).join('')}</div>
      <div class="filter-row">
        <div class="chips" role="group" aria-label="Lọc theo ngày">
          <button class="chip" type="button" data-date="" aria-pressed="${!state.date}">Mọi ngày</button>
          <button class="chip" type="button" data-date="${today}" aria-pressed="${state.date === today}">Hôm nay</button>
          <button class="chip" type="button" data-date="${todayStr(1)}" aria-pressed="${state.date === todayStr(1)}">Mai</button>
        </div>
        <label class="sr-only" for="date">Chọn ngày</label>
        <input class="input" type="date" id="date" value="${esc(state.date)}">
        <label class="sr-only" for="text">Tìm theo mã, tên khách, số điện thoại</label>
        <input class="input grow" type="search" id="text" placeholder="Tìm mã, tên, SĐT" value="${esc(state.text)}">
      </div>
    </div>
    ${transfers.length ? `<div class="panel tr-panel"><h2 class="h3">Pass sân (${transfers.length})</h2><ul class="tr-list">${transfers.map(transferRow).join('')}</ul></div>` : ''}
    ${matches.length ? `<div class="panel tr-panel" id="matches"><h2 class="h3">Ghép kèo (${matches.length})</h2><ul class="tr-list">${matches.map(matchRow).join('')}</ul></div>` : ''}
    ${state.id ? `<p class="notice" style="margin-bottom:var(--sp-3)">Đang xem một lịch đặt theo liên kết. <button class="btn btn-sm" type="button" data-clear-id>Xem tất cả lịch đặt</button></p>` : ''}
    ${cut ? `<p class="notice" role="status" id="truncated-note">${esc(cut)}</p>` : ''}
    <p class="result-note" role="status">${rows.length} lịch đặt${state.date ? ` ngày ${dm(state.date)}` : ''} · ${esc(pick[1].toLowerCase())}</p>
    <div class="panel bk-table">
      <div class="bk-head" aria-hidden="true"><span>Giờ đá</span><span>Khách</span><span>Sân</span><span>Tình trạng</span><span>Tiền</span><span></span></div>
      ${rows.length ? `<ul class="bk-list">${rows.map((b) => bookingRow(b)).join('')}</ul>` : '<p class="panel-empty">Không có lịch đặt nào khớp. Thử chọn "Tất cả" hoặc "Mọi ngày".</p>'}
    </div>`;
  paintAllChipFades();
  tickCountdowns(load);
}

// Mép nào còn chip bị khuất thì dải chip mờ dần ở mép đó (CSS đọc --fade-l / --fade-r).
function paintChipFade(el) {
  const max = el.scrollWidth - el.clientWidth;
  el.style.setProperty('--fade-l', el.scrollLeft > 1 ? '28px' : '0px');
  el.style.setProperty('--fade-r', max - el.scrollLeft > 1 ? '28px' : '0px');
}
function paintAllChipFades() { content.querySelectorAll('.filters .chips').forEach(paintChipFade); }
content.addEventListener('scroll', (e) => { if (e.target.matches?.('.filters .chips')) paintChipFade(e.target); }, true);
window.addEventListener('resize', paintAllChipFades);

content.addEventListener('click', (e) => {
  if (e.target.closest('[data-clear-id]')) {
    state.id = 0;
    syncUrl();
    return render();
  }
  const c = e.target.closest('.chip');
  if (!c) return;
  if ('status' in c.dataset) state.status = c.dataset.status;
  if ('date' in c.dataset) state.date = c.dataset.date;
  syncUrl();
  applyFilters();
});
content.addEventListener('change', (e) => {
  if (e.target.id !== 'date') return;
  state.date = e.target.value;
  syncUrl();
  applyFilters();
});
content.addEventListener('input', (e) => {
  if (e.target.id !== 'text') return;
  state.text = e.target.value;
  syncUrl();
  const pos = e.target.selectionStart;
  render();
  const t = $('#text');
  t.focus();
  t.setSelectionRange(pos, pos);
});

// Danh sách bị cắt ở 200 đơn mới nhất thì chọn ngày phải hỏi lại server theo ngày đó, nếu không đơn cũ không bao giờ tới được.
// Danh sách đủ thì lọc ngày ngay trên máy như cũ.
function applyFilters() {
  if (cut || loadedDate) {
    if (state.date !== loadedDate) return load();
  }
  render();
}

async function load() {
  try {
    await syncClock();
    const [list, trs, mts] = await Promise.all([api.owner.bookings({ venueId, ...(state.date ? { date: state.date } : {}) }), api.owner.transfers(), api.owner.matches()]);
    matches = mts.filter((m) => m.venueId === venueId);
    transfers = trs.filter((t) => t.venueId === venueId);
    const detailed = await withDetail(list.filter((b) => b.status === 'pending'));
    const byId = new Map(detailed.map((b) => [b.id, b]));
    all = list.map((b) => byId.get(b.id) || b);
    loadedDate = state.date;
    cut = truncatedText(list, state.date ? 'Chọn ngày khác hoặc gõ tìm kiếm để thu hẹp.' : 'Chọn một ngày ở bộ lọc để tới đơn cũ hơn.');
    const v = venues.find((x) => x.id === venueId);
    $('#sub').textContent = `${v.name} · ${all.length} lịch đặt`;
    render();
  } catch (err) {
    errorBox(content, err, load);
  }
}

if (await initPage()) {
  try {
    ({ venues, id: venueId } = await loadVenues());
    if (!venues.length) {
      content.innerHTML = '<div class="empty"><p>Bạn chưa có sân nào.</p><a class="btn btn-primary" href="/owner-settings.html">Thêm sân</a></div>';
    } else {
      // Liên kết (kể cả từ thông báo) tới đơn của một sân khác của chính chủ sân: chuyển sang sân đó. Đơn của người khác hoặc không có thì để trang báo không tìm thấy.
      if (state.id) {
        const b = await api.booking(state.id).catch(() => null);
        if (b && b.venueId !== venueId && venues.some((v) => v.id === b.venueId)) { venueId = b.venueId; rememberVenue(venueId); }
      }
      mountViewSwitch('list');
      $('#tools').innerHTML = `<label class="sr-only" for="venue">Sân của bạn</label><select class="select" id="venue" data-combobox></select>`;
      venueSelect($('#venue'), venues, venueId, (id) => {
        venueId = id;
        load();
      });
      wireActions(content, (id) => all.find((b) => b.id === id), load);
      wireTasks(content, () => matches, () => transfers, load);
      await load();
    }
  } catch (err) {
    errorBox(content, err, () => location.reload());
  }
}
