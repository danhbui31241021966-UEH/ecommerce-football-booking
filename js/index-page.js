// Trang chủ: mọi dữ liệu đi qua api.js; form tìm kiếm chuyển sang /products.html với điều kiện trên URL.
import { api } from '/js/api.js';
import { mountShell, toast } from '/js/ui/shell.js';
import { icon } from '/js/ui/icons.js';
import { teamSlotHref } from '/js/ui/match.js';
import { hoursFor, nearestHour, settleChoice } from '/js/ui/hours.js';
import { leagueCard } from '/js/ui/league-ui.js';
import { attachListbox } from '/js/ui/combobox.js';
import { ratingHtml, rankByRating } from '/js/ui/rating.js';
import { addDays, dateOf, hmToMin, minToHm, money, moneyShort, relativeDayLabel, timeOf } from '/js/ui/format.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const shortName = (n) => n.replace(/^Sân (bóng đá|bóng|cỏ nhân tạo|banh|mini)\s+/i, '').replace(/^Sân\s+/i, '');
const slotLink = (venueId, date, s) => teamSlotHref(venueId, date, s) || `/product-detail.html?id=${venueId}&date=${date}&slot=${s.start}&court=${s.courtId}`;
const isTeam = (s) => !!(s.match || s.teamMode);
// Mỗi (sân, giờ) tối đa hai dòng: ô đặt thường và ô Ghép kèo (ưu tiên trận đang chờ đội thứ hai hơn ô mở kèo mới). Thẻ sân chỉ liệt kê ô đặt thường.
const rank = (s) => (s.match ? 1 : s.teamMode ? 2 : 0);
const better = (s, cur) => !cur || rank(s) < rank(cur) || (rank(s) === rank(cur) && s.price < cur.price);

/** Mỗi (sân, giờ) lấy một ô rẻ nhất trong số các sân còn trống, sắp theo giờ rồi theo sân. */
function flatten(venues) {
  const best = new Map();
  for (const v of venues) {
    for (const s of v.availableSlots) {
      const k = `${v.id}|${s.start}|${isTeam(s) ? 1 : 0}`;
      if (better(s, best.get(k))) best.set(k, { ...s, venue: v });
    }
  }
  return [...best.values()].sort((a, b) => a.start.localeCompare(b.start) || a.venue.id - b.venue.id || isTeam(a) - isTeam(b));
}

function defaultChoice(nowTs, window) {
  const today = dateOf(nowTs);
  const min = hmToMin(timeOf(nowTs));
  if (min >= 21 * 60 + 30) return { date: addDays(today, 1), at: '19:00' };
  if (min < 17 * 60) return { date: today, at: '19:00' };
  return { date: today, at: minToHm(Math.min(22 * 60, Math.ceil((min + 1) / 60) * 60)) };
}

// Câu chào theo ngày ô tìm đang chọn sẵn: từ 21:30 (hết giờ đặt thường) là "Mai", trước 15:00 là "Hôm nay", còn lại "Tối nay".
function whenWord(choiceDate, nowTs) {
  if (choiceDate > dateOf(nowTs)) return 'Mai';
  return hmToMin(timeOf(nowTs)) < 15 * 60 ? 'Hôm nay' : 'Tối nay';
}

function fillSearch(meta, districts) {
  const today = dateOf(meta.now);
  const choice = settleChoice(defaultChoice(meta.now), meta.now, meta.bookingWindowDays);
  $('hero-when').textContent = whenWord(choice.date, meta.now);
  $('f-date').innerHTML = Array.from({ length: meta.bookingWindowDays }, (_, i) => addDays(today, i))
    .map((d) => `<option value="${d}"${d === choice.date ? ' selected' : ''}>${relativeDayLabel(d, today)}</option>`)
    .join('');
  const paintHours = (keep) => {
    const list = hoursFor($('f-date').value, meta.now);
    const at = nearestHour(list, keep);
    $('f-at').innerHTML = list.map((t) => `<option${t === at ? ' selected' : ''}>${t}</option>`).join('');
  };
  paintHours(choice.at);
  $('f-date').addEventListener('change', () => paintHours($('f-at').value));
  $('f-district').insertAdjacentHTML('beforeend', districts.map((d) => `<option>${esc(d)}</option>`).join(''));
  $('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(e.target)) if (v) params.set(k, v);
    location.href = `/products.html?${params}`;
  });
  return choice;
}

function renderTonight(rows, date, today, at) {
  $('tonight-meta').textContent = `Quanh ${at} · ${relativeDayLabel(date, today)}`;
  $('tonight-more').href = `/products.html?date=${date}`;
  // Lấy các giờ gần giờ ô tìm đang chọn (không phải giờ sớm nhất trong ngày: khuya thì đó là 00:00, 01:00).
  // Giữ chỗ cho tối đa 2 dòng Ghép kèo để không bị đẩy ra ngoài danh sách bởi các giờ đặt thường.
  const near = (list, n) => [...list].sort((a, b) => Math.abs(hmToMin(a.start) - hmToMin(at)) - Math.abs(hmToMin(b.start) - hmToMin(at)) || a.start.localeCompare(b.start)).slice(0, n);
  const shown = [...near(rows.filter((s) => !isTeam(s)), 5), ...near(rows.filter(isTeam), 1)].sort((a, b) => a.start.localeCompare(b.start) || a.venue.id - b.venue.id || isTeam(a) - isTeam(b));
  $('tonight-note').hidden = !shown.some((s) => s.discountPercent);
  $('tonight-rows').innerHTML = shown.length
    ? shown
        .map(
          (s, i) => `<a class="tonight-row${i >= 4 ? ' extra' : ''}" href="${slotLink(s.venue.id, date, s)}"><span class="t">${s.start}</span><span class="what"><b>${esc(shortName(s.venue.name))}</b><span>${esc(s.courtName)} · Sân ${s.fieldType}</span></span><span class="cost"><span class="price">${money(s.price)}</span>${s.discountPercent ? `<span class="tag-sale">-${s.discountPercent}%</span>` : ''}${isTeam(s) ? '<span class="tag-team">Ghép kèo</span>' : ''}</span></a>`,
        )
        .join('')
    : '<p class="muted" style="padding:var(--sp-4) 0">Không còn giờ trống phù hợp ở thời điểm này.</p>';
}

function renderVenues(venues, date, today, at) {
  const plain = (v) => v.availableSlots.filter((s) => !isTeam(s));
  const top = venues.filter((v) => plain(v).length).sort((a, b) => plain(b).length - plain(a).length).slice(0, 4);
  $('venue-list').innerHTML = top
    .map((v, i) => {
      const byStart = new Map();
      for (const s of v.availableSlots) if (!isTeam(s) && better(s, byStart.get(s.start))) byStart.set(s.start, s);
      const slots = [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
      // Hai giờ gần giờ ô tìm đang chọn (không phải giờ sớm nhất: khuya là 00:00). Hôm nay thì chừa chỗ cho giờ chót giảm giá nếu có.
      const dist = (s) => Math.abs(hmToMin(s.start) - hmToMin(at));
      const pills = [...slots].sort((a, b) => dist(a) - dist(b) || a.start.localeCompare(b.start)).slice(0, 2);
      const sale = date === today ? slots.find((s) => s.discountPercent && !pills.includes(s)) : null;
      if (sale) pills[1] = sale;
      pills.sort((a, b) => a.start.localeCompare(b.start));
      const more = slots.length - pills.length;
      const unit = v.slotMinutes === 60 ? 'giờ' : `ca ${v.slotMinutes} phút`;
      const types = v.fieldTypes.map((t) => `Sân ${t}`).join(' · ');
      return `<article class="venue">
            <span class="no">0${i + 1}</span>
            <a class="photo" href="/product-detail.html?id=${v.id}&date=${date}" tabindex="-1" aria-hidden="true">${v.imageUrl ? `<img src="${esc(v.imageUrl)}" width="900" height="600" loading="lazy" alt="">` : '<span class="no-photo">Chưa có ảnh</span>'}</a>
            <h3><a href="/product-detail.html?id=${v.id}&date=${date}">${esc(v.name)}</a></h3>
            <div class="meta"><span data-icon="pin">${esc(v.district)}</span><span>${types}</span><span data-icon="${v.requiresApproval ? 'hourglass' : 'bolt'}">${v.requiresApproval ? 'Chủ sân duyệt' : 'Xác nhận ngay'}</span></div>
            <p class="venue-rating">${ratingHtml(v)}</p>
            <p class="from"><span class="price">${money(v.minPrice)}</span> <span class="muted">– ${money(v.maxPrice)} / ${unit}</span></p>
            <p class="slot-row-label">Giờ còn trống</p>
            <div class="slot-pills">
              ${pills.map((s) => `<a class="slot-pill${s.discountPercent ? ' sale' : ''}${isTeam(s) ? ' team' : ''}" href="${slotLink(v.id, date, s)}"><span class="t">${s.start}</span><span class="p">${isTeam(s) ? `Ghép kèo · ${moneyShort(s.price)}` : `${moneyShort(s.price)}${s.discountPercent ? ` · -${s.discountPercent}%` : ''}`}</span></a>`).join('')}
              ${more > 0 ? `<a class="slot-pill more" href="/product-detail.html?id=${v.id}&date=${date}"><span class="t">+${more}</span><span class="p">giờ khác</span></a>` : ''}
            </div>
          </article>`;
    })
    .join('');
}

function decorate() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    el.insertAdjacentHTML(el.childElementCount || el.textContent.trim() ? 'afterbegin' : 'beforeend', icon(el.dataset.icon, 16));
  });
}

// Ảnh đầu trang: ảnh trong HTML hiện ngay; các ảnh sau tải ngầm và chỉ vào vòng đổi khi đã tải xong. Máy tắt chuyển động chỉ giữ ảnh đầu.
const HERO_SLIDES = [
  { small: '/images/photos/hero-13907420-800.jpg', large: '/images/photos/hero-13907420-1600.jpg', alt: 'Hai cầu thủ áo xanh vàng và áo đỏ tranh bóng trên sân cỏ nhân tạo về đêm, thủ môn áo vàng đứng trước khung thành' },
  { small: '/images/photos/hero-13907430-800.jpg', large: '/images/photos/hero-13907430-1600.jpg', alt: 'Cầu thủ áo xanh và áo đỏ đang chạy bóng trên sân cỏ nhân tạo có lưới bao và đèn pha' },
  { small: '/images/photos/hero-13907438-800.jpg', large: '/images/photos/hero-13907438-1600.jpg', alt: 'Toàn cảnh một trận bóng đá mini trên sân cỏ nhân tạo về đêm, đèn pha sáng quanh sân' },
  { small: '/images/photos/hero-13907445-800.jpg', large: '/images/photos/hero-13907445-1600.jpg', alt: 'Cầu thủ áo xanh vàng rê bóng qua cầu thủ áo đỏ trước khung thành trên sân cỏ nhân tạo' },
  { small: '/images/photos/hero-13907452-800.jpg', large: '/images/photos/hero-13907452-1600.jpg', alt: 'Cầu thủ áo trắng quần cam sút bóng trên sân cỏ nhân tạo, đồng đội đứng chờ bên đường biên' },
];
const HERO_MS = 6500;

function startHeroSlides() {
  const hero = document.querySelector('.hero-main');
  const first = hero?.querySelector('picture img');
  if (!first || !HERO_SLIDES.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  first.classList.add('hero-slide', 'is-on');
  const imgs = [first];
  let at = 0;
  let timer = 0;
  const next = () => {
    if (imgs.length < 2) return;
    imgs[at].classList.remove('is-on');
    imgs[at].setAttribute('aria-hidden', 'true');
    at = (at + 1) % imgs.length;
    imgs[at].classList.add('is-on');
    imgs[at].removeAttribute('aria-hidden');
  };
  const add = (slide) => {
    const probe = new Image();
    probe.sizes = '(min-width: 960px) 67vw, 100vw';
    probe.srcset = `${slide.small} 800w, ${slide.large} 1600w`;
    probe.onload = () => {
      const img = document.createElement('img');
      img.className = 'hero-slide';
      img.src = slide.large;
      img.srcset = probe.srcset;
      img.sizes = probe.sizes;
      img.width = 1600;
      img.height = 1067;
      img.alt = slide.alt;
      img.setAttribute('aria-hidden', 'true');
      if (slide.pos) img.style.objectPosition = slide.pos;
      first.closest('picture').after(img);
      imgs.push(img);
      if (imgs.length === 2) {
        hero.classList.add('slides');
        timer = setInterval(next, HERO_MS);
      }
    };
    probe.onerror = () => {};
  };
  // Tải lần lượt sau khi trang đã xong việc chính, để không giành băng thông với ảnh đầu và dữ liệu.
  const run = () => HERO_SLIDES.forEach((s, i) => setTimeout(() => add(s), i * 800));
  if (document.readyState === 'complete') setTimeout(run, 1200);
  else addEventListener('load', () => setTimeout(run, 1200), { once: true });
  addEventListener('pagehide', () => clearInterval(timer));
}

// Gõ tên (không cần dấu) hoặc địa chỉ sân để tới thẳng trang chi tiết. Danh sách sân lấy một lần từ GET /api/venues.
async function venueJump() {
  const input = $('venue-jump');
  let venues = [];
  try {
    venues = (await api.venues({})).venues;
  } catch {
    return; // ô vẫn tắt: đây chỉ là lối tắt, form tìm bên trên vẫn dùng được
  }
  input.disabled = false;
  attachListbox(input, {
    mode: 'free',
    emptyText: 'Không thấy sân nào khớp',
    getItems: () => venues.map((v) => ({ value: v.id, label: v.name, sub: [v.address, v.district].filter(Boolean).join(', ') })),
    onPick: (it) => { location.href = `/product-detail.html?id=${it.value}`; },
  });
}

async function main() {
  mountShell();
  decorate();
  try {
    const [meta, districts] = await Promise.all([api.meta(), api.districts()]);
    const choice = fillSearch(meta, districts);
    const today = dateOf(meta.now);
    const first = await api.venues({ date: today });
    const todayRows = flatten(first.venues);
    let listDate = today;
    let listVenues = first.venues;
    let rows = todayRows;
    // Từ 21:30 câu chào là "Mai", nên cột giờ trống cũng lấy ngày mai thay vì vài giờ cuối của hôm nay.
    if ((rows.length < 6 || defaultChoice(meta.now).date > today) && meta.bookingWindowDays > 1) {
      const next = addDays(today, 1);
      const r = await api.venues({ date: next });
      listDate = next;
      listVenues = r.venues;
      rows = flatten(r.venues);
    }
    // Danh sách "còn trống" theo loại sân đang chọn ở ô tìm (Sân 5 / Sân 7 / Tất cả).
    const paintTonight = () => {
      const type = $('search').elements.fieldType.value;
      renderTonight(type ? rows.filter((s) => String(s.fieldType) === type) : rows, listDate, today, $('f-at').value || choice.at);
    };
    paintTonight();
    $('search').elements.fieldType.addEventListener('change', () => { paintTonight(); decorate(); });
    renderVenues(listVenues, listDate, today, $('f-at').value || choice.at);
    decorate();
  } catch (e) {
    toast(e.message || 'Không tải được dữ liệu', { error: true });
    $('tonight-meta').textContent = 'Không tải được dữ liệu';
  }
}
// Dải giải đấu nằm sau phần chính và tự ẩn nếu không có giải (hoặc tải lỗi): không chen vào việc đặt sân.
async function homeLeagues() {
  try {
    const list = (await api.leagues()).filter((l) => l.status !== 'finished').slice(0, 3);
    if (!list.length) return;
    $('hl-list').innerHTML = list.map(leagueCard).join('');
    $('home-leagues').hidden = false;
  } catch {
    /* dải này chỉ là lối vào phụ */
  }
}
// Mục sân đánh giá cao: điểm trung bình giảm dần, bằng điểm thì nhiều lượt hơn trước, rồi theo tên; chỉ sân có ít nhất một lượt. Tự ẩn nếu chưa có.
async function homeTopRated() {
  try {
    const top = rankByRating((await api.venues()).venues).slice(0, 6);
    if (!top.length) return;
    $('tr-list').innerHTML = top.map((v, i) => `<li class="card card-hover venue-card top-rated-card">
      <a class="media" href="/product-detail.html?id=${v.id}" tabindex="-1" aria-hidden="true">${v.imageUrl ? `<img src="${esc(v.imageUrl)}" width="900" height="450" loading="lazy" alt="">` : '<span class="no-photo">Chưa có ảnh</span>'}<span class="tr-rank">${i + 1}</span></a>
      <div class="body"><a class="title" href="/product-detail.html?id=${v.id}">${esc(v.name)}</a>
        <div>${ratingHtml(v)}</div>
        <div class="meta"><span data-icon="pin">${esc(v.district)}</span><span>${v.fieldTypes.map((t) => `Sân ${t}`).join(' · ')}</span></div>
        <div><span class="price">${money(v.minPrice)}</span> <span class="muted">– ${money(v.maxPrice)} / ${v.slotMinutes === 60 ? 'giờ' : `ca ${v.slotMinutes} phút`}</span></div></div></li>`).join('');
    $('top-rated').hidden = false;
    decorate();
  } catch {
    /* mục phụ: lỗi thì ẩn */
  }
}
startHeroSlides();
venueJump();
main().then(homeLeagues).then(homeTopRated);
