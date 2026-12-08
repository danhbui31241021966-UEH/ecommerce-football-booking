// Dịch vụ mail dùng chung của tiến trình Express. Dựng một lần từ biến môi trường; không đặt MAIL_TRANSPORT thì current() = null (mail tắt).
const { loadEmbeddedConfig } = require('./config');
const { createTransport } = require('./transport');
const { createMailService } = require('./service');

let svc;
let ready = false;

function current() {
  if (!ready) {
    const cfg = loadEmbeddedConfig(process.env);
    const transport = cfg ? createTransport(cfg) : null;
    svc = cfg ? Object.assign(createMailService({ config: cfg, transport, log: (m) => console.warn(`mail: ${m}`) }), { transport }) : null;
    ready = true;
    // Kiểm kết nối SMTP lúc khởi động (không chặn khởi động): hỏng thì người vận hành thấy ngay trong log, không phải chờ lần gửi đầu.
    const t = svc && svc.config.transport === 'smtp' ? svc.transport : null;
    if (t && t.verify) t.verify().then(() => console.log('mail: SMTP sẵn sàng'), (e) => console.error(`mail: SMTP không dùng được code=${e && e.code ? e.code : 'unknown'}`));
  }
  return svc;
}

/** Cho test: đặt service tự dựng (hoặc null để tắt mail). */
function configure(service) { svc = service; ready = true; }
function reset() { svc = undefined; ready = false; }

module.exports = { current, configure, reset };
