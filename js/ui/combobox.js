// Ô chọn có tìm kiếm, gõ không dấu vẫn ra. Dùng chung cho mọi trang.
// - Cách dùng 1: thêm data-combobox vào <select>. Select gốc vẫn giữ giá trị, vẫn phát "change" (mã đang đọc .value hay nghe change không phải sửa);
//   chỉ thêm một ô nhập hiển thị thay nó. Option đổi sau khi tải (innerHTML, dialog dựng lại) thì ô tự theo kịp.
// - Cách dùng 2: attachListbox(input, ...) cho ô gõ tự do (vd. gõ tên sân ở trang chủ để tới thẳng trang sân đó).
import { fold } from '/js/ui/fold.js';

let seq = 0;
const MAX_H = 288;
const GAP = 4;

/** Danh sách sổ gắn vào một <input>. getItems() trả [{ value, label, sub? }]; onPick(item) khi người dùng chọn.
 *  mode "select": ô hiện tên mục đang chọn, mở ra thì hiện đủ mục. mode "free": ô để trống, chỉ hiện mục khi có chữ. */
export function attachListbox(input, { getItems, onPick, selectedValue = () => null, restore = () => '', mode = 'select', emptyText = 'Không có mục nào khớp' }) {
  const id = `cb${++seq}`;
  const list = document.createElement('ul');
  list.className = 'cb-list';
  list.id = `${id}-list`;
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  const host = () => input.closest('dialog') || document.body; // trong dialog showModal thì danh sách phải nằm trong dialog mới không bị che
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocapitalize', 'off');
  input.spellcheck = false;

  let open = false;
  let typed = false;
  let shown = [];
  let active = -1;

  const visible = () => {
    const items = getItems();
    if (mode === 'free' && !input.value.trim()) return [];
    if (!typed) return items;
    const q = fold(input.value).trim().replace(/\s+/g, ' ');
    return q ? items.filter((it) => fold(`${it.label} ${it.search ?? it.sub ?? ''}`).includes(q)) : items;
  };

  function place() {
    const r = input.getBoundingClientRect();
    const vv = window.visualViewport;
    const top = vv ? vv.offsetTop : 0;
    const bottom = top + (vv ? vv.height : window.innerHeight);
    const left = vv ? vv.offsetLeft : 0;
    const right = left + (vv ? vv.width : window.innerWidth);
    const below = bottom - r.bottom - GAP - 8;
    const above = r.top - top - GAP - 8;
    const flip = below < 180 && above > below;
    const width = Math.min(Math.max(r.width, 240), right - left - 16);
    const x = Math.max(left + 8, Math.min(r.left, right - 8 - width));
    list.style.width = `${width}px`;
    list.style.left = `${x}px`;
    list.style.maxHeight = `${Math.max(96, Math.min(MAX_H, flip ? above : below))}px`;
    if (flip) { list.style.top = 'auto'; list.style.bottom = `${window.innerHeight - r.top + GAP}px`; }
    else { list.style.bottom = 'auto'; list.style.top = `${r.bottom + GAP}px`; }
  }

  function paint() {
    shown = visible();
    const sel = selectedValue();
    list.textContent = '';
    if (!shown.length) {
      if (mode === 'free' && !input.value.trim()) { setOpen(false); return; }
      const li = document.createElement('li');
      li.className = 'cb-empty';
      li.setAttribute('role', 'presentation');
      li.textContent = emptyText;
      list.append(li);
    }
    shown.forEach((it, i) => {
      const li = document.createElement('li');
      li.id = `${id}-o${i}`;
      li.className = 'cb-opt';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(sel != null && it.value === sel));
      const b = document.createElement('span');
      b.className = 'cb-label';
      b.textContent = it.label;
      li.append(b);
      if (it.sub) { const s = document.createElement('span'); s.className = 'cb-sub'; s.textContent = it.sub; li.append(s); }
      li.addEventListener('mousemove', () => { if (active !== i) setActive(i, false); });
      li.addEventListener('click', () => pick(i));
      list.append(li);
    });
    const at = typed ? 0 : shown.findIndex((it) => it.value === sel);
    setActive(shown.length ? Math.max(0, at) : -1, true);
  }

  function setActive(i, scroll) {
    list.querySelectorAll('.cb-opt.is-active').forEach((el) => el.classList.remove('is-active'));
    active = i;
    const el = i >= 0 ? list.children[i] : null;
    if (el?.classList.contains('cb-opt')) {
      el.classList.add('is-active');
      input.setAttribute('aria-activedescendant', el.id);
      if (scroll) el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function setOpen(v) {
    if (v === open) return;
    open = v;
    list.hidden = !v;
    input.setAttribute('aria-expanded', String(v));
    if (v) {
      host().append(list);
      place();
      window.addEventListener('resize', place);
      window.addEventListener('scroll', place, true);
      window.visualViewport?.addEventListener('resize', place);
      window.visualViewport?.addEventListener('scroll', place);
    } else {
      input.removeAttribute('aria-activedescendant');
      list.remove();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('scroll', place);
    }
  }

  function show() {
    if (input.disabled || input.readOnly) return;
    if (!open) { setOpen(true); }
    paint();
    if (open) place();
  }

  function close(revert) {
    setOpen(false);
    typed = false;
    if (revert) input.value = restore();
  }

  function pick(i) {
    const it = shown[i];
    if (!it) return;
    close(false);
    typed = false;
    input.value = mode === 'free' ? it.label : restore();
    onPick(it);
    if (mode === 'select') {
      input.value = restore();
      // Gõ tiếp để tìm sân khác ngay cả khi ô vẫn giữ focus sau khi chọn.
      if (document.activeElement === input) input.select();
    }
  }

  input.addEventListener('input', () => { typed = true; setOpen(true); paint(); place(); });
  input.addEventListener('click', () => { if (!open) { typed = false; show(); } });
  input.addEventListener('focus', () => { if (mode === 'select') input.select(); });
  input.addEventListener('blur', () => close(true));
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const last = shown.length - 1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { typed = false; show(); return; }
      if (!shown.length) return;
      setActive(e.key === 'ArrowDown' ? (active >= last ? 0 : active + 1) : (active <= 0 ? last : active - 1), true);
    } else if (e.key === 'Home' && open && !e.shiftKey) {
      if (shown.length) { e.preventDefault(); setActive(0, true); }
    } else if (e.key === 'End' && open && !e.shiftKey) {
      if (shown.length) { e.preventDefault(); setActive(last, true); }
    } else if (e.key === 'Enter') {
      if (open && active >= 0) { e.preventDefault(); pick(active); } // Enter chọn mục đang sáng, không gửi biểu mẫu
      else if (open) e.preventDefault();
    } else if (e.key === 'Escape') {
      if (open) { e.preventDefault(); e.stopPropagation(); close(true); } // Esc đóng danh sách trước, không đóng luôn dialog chứa nó
    } else if (e.key === 'Tab') close(true);
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // bấm vào danh sách không làm ô mất focus

  return { open: show, close: () => close(true), refresh() { if (open) paint(); }, destroy() { setOpen(false); list.remove(); } };
}

const enhanced = new WeakMap();

/** Bọc một <select>: ô nhập thay nó trên giao diện, select gốc ẩn khỏi mắt và bàn phím nhưng vẫn giữ giá trị và phát "change". */
export function combobox(select) {
  if (enhanced.has(select) || !select.isConnected) return enhanced.get(select);
  const input = document.createElement('input');
  input.type = 'text';
  input.className = `${select.className} cb-input`.trim();
  input.placeholder = select.dataset.placeholder || '';
  const labels = [...select.labels || []];
  const wrapped = labels.some((l) => l.contains(select));
  if (!wrapped && labels.length) {
    labels.forEach((l) => { if (!l.id) l.id = `cb-l${++seq}`; });
    input.setAttribute('aria-labelledby', labels.map((l) => l.id).join(' '));
  }
  select.before(input); // đứng trước select để nhãn bọc ngoài (label > select) trỏ vào ô nhập
  select.classList.add('cb-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  const options = () => [...select.options];
  const text = () => select.selectedOptions[0]?.textContent.trim() ?? '';
  const sync = () => {
    input.disabled = select.disabled;
    if (document.activeElement !== input) input.value = text();
    api.refresh();
  };
  const api = attachListbox(input, {
    getItems: () => options().filter((o) => !o.disabled).map((o) => ({ value: o.value, label: o.textContent.trim() })),
    selectedValue: () => select.value,
    restore: text,
    onPick(it) {
      if (it.value === select.value) return;
      select.value = it.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    },
  });
  // Mã trang gán .value / .selectedIndex trực tiếp thì không có sự kiện: bắt ngay ở setter để ô theo kịp.
  for (const prop of ['value', 'selectedIndex']) {
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
    Object.defineProperty(select, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); sync(); } });
  }
  new MutationObserver(sync).observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
  // Bấm nhãn thì vào ô nhập (nhãn trỏ bằng for vào select gốc đang ẩn).
  labels.forEach((l) => l.addEventListener('click', (e) => { if (!wrapped && e.target !== input) input.focus(); }));
  select.addEventListener('change', sync);
  enhanced.set(select, api);
  sync();
  return api;
}

const scan = (root) => {
  if (root.nodeType !== 1) return;
  if (root.matches?.('select[data-combobox]')) combobox(root);
  root.querySelectorAll?.('select[data-combobox]').forEach(combobox);
};
scan(document.documentElement);
new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
