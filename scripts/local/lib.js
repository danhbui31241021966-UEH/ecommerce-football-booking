// Phần chung của ba lệnh chạy Local (setup, check, db:reset): đọc .env của máy, nối MySQL, nói lỗi bằng lời người không chuyên.
// Chạy được trên Windows và Mac (chỉ Node, không dùng bash). Không in mật khẩu ra màn hình, không chạm DB nào ngoài máy này.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { Writable } = require('stream');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

const ROOT = path.join(__dirname, '..', '..');
const ENV_PATH = path.join(ROOT, '.env');
const MIN_NODE = 20;
const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '::1'];
const SYSTEM_DBS = ['mysql', 'sys', 'information_schema', 'performance_schema'];
const ENV_KEYS = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'SESSION_SECRET', 'NODE_ENV', 'PORT'];

const nodeMajor = () => Number(process.versions.node.split('.')[0]);
const hasDeps = () => fs.existsSync(path.join(ROOT, 'node_modules', 'express')) && fs.existsSync(path.join(ROOT, 'node_modules', 'mysql2'));

/** Nội dung .env của máy (chỉ trong tệp, không lấy từ biến môi trường của terminal); null nếu chưa có tệp. */
function readEnvFile() {
  if (!fs.existsSync(ENV_PATH)) return null;
  return dotenv.parse(fs.readFileSync(ENV_PATH, 'utf8'));
}

/** Giá trị kết nối từ .env, kèm mặc định như src/config.js. */
function dbSettings(env) {
  return {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || '',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || '',
  };
}

/** Các điều khiến lệnh từ chối làm việc với cấu hình này: DB không nằm trên máy này, tên DB hệ thống, chế độ production. Rỗng là an toàn. */
function safetyProblems(env) {
  const s = dbSettings(env);
  const out = [];
  if (!LOCAL_HOSTS.includes(s.host)) out.push({ what: `DB_HOST là "${s.host}", không phải máy này`, fix: 'Bản Local chỉ dùng MySQL ngay trên máy bạn: đặt DB_HOST=127.0.0.1 trong tệp .env.' });
  if (!/^[A-Za-z0-9_]+$/.test(s.database) || SYSTEM_DBS.includes(s.database.toLowerCase())) out.push({ what: `DB_NAME "${s.database}" không dùng được`, fix: 'Dùng tên chỉ gồm chữ, số, gạch dưới, ví dụ football_booking (không dùng tên mysql, sys...).' });
  if ((env.NODE_ENV || '') === 'production') out.push({ what: 'NODE_ENV=production trong .env', fix: 'Đổi thành NODE_ENV=development (production chỉ dành cho máy chủ thật).' });
  return out;
}

/** Biến môi trường của terminal đang ghi đè .env (dotenv không đè biến đã có): trả danh sách tên biến lệch. */
function shellOverrides(env) {
  return ENV_KEYS.filter((k) => process.env[k] !== undefined && env[k] !== undefined && process.env[k] !== env[k]);
}

/** Nói một lỗi MySQL bằng lời thường. */
function explainMysql(err, s) {
  const where = `${s.host}:${s.port}`;
  const c = err.code || '';
  if (['ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENOTFOUND', 'ECONNRESET'].includes(c)) {
    return { what: `Không nối được MySQL ở ${where}`, fix: 'MySQL chưa bật hoặc đang nghe cổng khác. Windows: bấm Win+R, gõ services.msc, tìm dịch vụ có tên bắt đầu bằng "MySQL" (tên chính xác tùy bản đã cài, thường kèm số phiên bản), bấm chuột phải rồi Start. Mac: System Settings > MySQL > Start MySQL Server. Nếu MySQL dùng cổng khác 3306, sửa DB_PORT trong .env.' };
  }
  if (c === 'ER_ACCESS_DENIED_ERROR' || c === 'ER_ACCESS_DENIED_NO_PASSWORD_ERROR') {
    return { what: `MySQL từ chối tài khoản "${s.user}" (sai tên hoặc sai mật khẩu)`, fix: 'Mật khẩu là mật khẩu root bạn đặt lúc cài MySQL (không phải mật khẩu đăng nhập Windows/Mac). Sửa DB_USER, DB_PASSWORD trong .env, hoặc xóa .env rồi chạy lại npm run setup để nhập lại.' };
  }
  if (c === 'ER_BAD_DB_ERROR') {
    return { what: `Chưa có database "${s.database}"`, fix: 'Chạy npm run setup, lệnh này tự tạo database.' };
  }
  if (c === 'ER_DBACCESS_DENIED_ERROR' || c === 'ER_SPECIFIC_ACCESS_DENIED_ERROR') {
    return { what: `Tài khoản "${s.user}" không đủ quyền với database "${s.database}"`, fix: 'Dùng tài khoản root của MySQL (DB_USER=root) cho bản Local.' };
  }
  return { what: `Lỗi MySQL ${c || ''}: ${String(err.message || err).replace(/\s+/g, ' ').slice(0, 160)}`, fix: 'Chụp màn hình dòng này gửi người hỗ trợ.' };
}

async function connect(s, { withDb = true, multi = false } = {}) {
  return mysql.createConnection({
    host: s.host, port: s.port, user: s.user, password: s.password, ...(withDb ? { database: s.database } : {}),
    connectTimeout: 4000, multipleStatements: multi, charset: 'utf8mb4',
  });
}

const CORE_TABLES = ['users', 'venues', 'bookings'];

/** Tên bảng của GGO, đọc từ CREATE TABLE trong db/schema.sql (cộng schema_migrations). Chỉ so tên, không so cột. */
function ggoTableNames() {
  const sql = fs.readFileSync(path.join(ROOT, 'db', 'schema.sql'), 'utf8');
  const names = new Set(['schema_migrations']);
  for (const m of sql.matchAll(/CREATE TABLE(?: IF NOT EXISTS)?\s+`?([A-Za-z0-9_]+)`?/gi)) names.add(m[1].toLowerCase());
  return names;
}

/**
 * Phân loại database (nhận kết nối không cần chọn sẵn database). Chỉ ghi vào database khi chắc do GGO dựng, theo dấu do chính đường khởi tạo của dự án để lại,
 * không theo hình dạng bảng (hình dạng bảng là thứ người dùng được dạy sửa):
 *  - empty: chưa có bảng nào (hoặc chưa có database);
 *  - ggo: có bảng schema_migrations chứa ít nhất một tên bước nâng cấp của repo (applySchema ghi các tên này khi dựng), hoặc mọi bảng đều chưa có dòng nào VÀ mọi tên bảng đều là tên bảng của GGO (dựng dở, không có gì để mất; bảng lạ dù rỗng vẫn là đồ của người khác);
 *  - foreign: còn lại. Không ghi gì vào, không xóa bảng nào.
 */
async function dbState(conn, database) {
  const [t] = await conn.query("SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE'", [database]);
  const names = t.map((r) => String(r.name));
  const out = { tables: names.length, users: 0, venues: 0, bookings: 0, hasData: false, strange: [], kind: 'empty' };
  if (names.length === 0) return out;
  const q = (n) => `\`${database}\`.\`${n}\``;
  const count = async (n) => { try { return Number((await conn.query(`SELECT COUNT(*) AS n FROM ${q(n)}`))[0][0].n); } catch { return 0; } };
  let marked = false;
  if (names.some((n) => n.toLowerCase() === 'schema_migrations')) {
    try {
      const known = new Set(require('../../src/migrations').listMigrations());
      const [rows] = await conn.query(`SELECT name FROM ${q('schema_migrations')}`);
      marked = rows.some((r) => known.has(String(r.name)));
    } catch { marked = false; } // bảng cùng tên của dự án khác (không có cột name) thì không phải dấu của GGO
  }
  let rows = 0;
  if (!marked) { for (const n of names) rows += await count(n); }
  if (!marked) {
    const known = ggoTableNames();
    const strange = names.filter((n) => !known.has(n.toLowerCase()));
    if (rows > 0 || strange.length) { out.kind = 'foreign'; out.strange = strange.length ? strange : names; return out; }
  }
  out.kind = 'ggo';
  for (const k of CORE_TABLES) if (names.map((n) => n.toLowerCase()).includes(k)) out[k] = await count(k);
  out.hasData = out.users > 0 || out.venues > 0 || out.bookings > 0;
  return out;
}

/** Câu báo cho database không nhận ra là của GGO: dừng, không ghi gì, không xóa gì. */
function foreignMessage(database, st) {
  const list = st.strange.slice(0, 5).join(', ') + (st.strange.length > 5 ? ', ...' : '');
  return {
    what: `Database "${database}" đang có bảng mà GGO không nhận ra là do GGO dựng (bảng: ${list})`,
    fix: 'Không xóa gì cả. Chọn một tên database khác chưa dùng, ví dụ football_booking: sửa DB_NAME trong .env (hoặc xóa .env rồi chạy lại npm run setup và gõ tên mới). Lệnh sẽ tự tạo database mới. Nếu đây đúng là database GGO cũ của bạn (dựng trước khi có bảng schema_migrations), cũng đổi sang tên mới, hoặc chạy db:init rồi db:seed bằng tay nếu chấp nhận xóa nó.',
  };
}

/** Các dòng MySQL đã chạy thử đủ cả cài đặt, nạp mẫu và đăng nhập (8.0.46, 8.4.13, 9.7.4). Bản khác: báo rõ là chưa thử. */
const TESTED_MYSQL = ['8.0', '8.4', '9.7'];
const MYSQL_URL = 'https://dev.mysql.com/downloads/mysql/';

/** Trả { fail: {what, fix} } nếu chắc chắn không dùng được, { note } nếu chưa thử, {} nếu đã thử chạy tốt. */
function mysqlVersionJudgement(version) {
  const v = String(version);
  if (/mariadb/i.test(v)) return { fail: { what: `Đây là MariaDB (${v}), không phải MySQL`, fix: `GGO cần MySQL 8 (MariaDB, kể cả bản đi kèm XAMPP, không chạy được). Cài MySQL 8.4 Community Server từ ${MYSQL_URL} và dùng cổng khác nếu XAMPP đang giữ 3306.` } };
  const [major, minor] = v.split('.').map(Number);
  if (!(major >= 8)) return { fail: { what: `MySQL ${v} quá cũ (cần 8.0 trở lên)`, fix: `Cài MySQL 8.4 Community Server từ ${MYSQL_URL} .` } };
  if (TESTED_MYSQL.includes(`${major}.${minor}`)) return {};
  return { note: `MySQL ${v} chưa được thử với GGO (đã chạy tốt: ${TESTED_MYSQL.join(', ')}). Thường vẫn chạy; nếu gặp lỗi lạ, cài MySQL 8.4 theo hướng dẫn.` };
}

/** Hỏi từng dòng; dùng được cả khi gõ tay (ẩn mật khẩu) lẫn khi đầu vào là ống (dùng để thử tự động). */
function makeAsker() {
  let muted = false;
  const out = new Writable({ write(chunk, enc, cb) { if (!muted) process.stdout.write(chunk, enc); cb(); } });
  const rl = readline.createInterface({ input: process.stdin, output: out, terminal: Boolean(process.stdin.isTTY) });
  const queue = [];
  const waiters = [];
  let closed = false;
  rl.on('line', (l) => (waiters.length ? waiters.shift()(l) : queue.push(l)));
  rl.on('close', () => { closed = true; waiters.splice(0).forEach((w) => w(null)); });
  const next = () => new Promise((resolve) => (queue.length ? resolve(queue.shift()) : closed ? resolve(null) : waiters.push(resolve)));
  return {
    async ask(question, { def = '', secret = false } = {}) {
      process.stdout.write(def && !secret ? `${question} [${def}]: ` : `${question}: `);
      muted = secret;
      const line = await next();
      muted = false;
      if (secret && process.stdin.isTTY) process.stdout.write('\n');
      if (line === null) return def;
      const v = line.trim();
      return v === '' ? def : (secret ? line.replace(/\r$/, '') : v);
    },
    close: () => rl.close(),
  };
}

const say = (s = '') => console.log(s);
const bad = (what, fix) => { console.log(`[LOI] ${what}`); if (fix) console.log(`      Cách sửa: ${fix}`); };

/** Chép giá trị của .env vào process.env (đè lên biến của terminal) trước khi nạp mã của dự án, để mã chỉ thấy cấu hình của máy này. */
function applyEnvFile(env) {
  for (const [k, v] of Object.entries(env)) process.env[k] = v;
}

module.exports = {
  ROOT, ENV_PATH, MIN_NODE, ENV_KEYS, nodeMajor, hasDeps, readEnvFile, dbSettings, safetyProblems, shellOverrides, explainMysql, connect, mysqlVersionJudgement, dbState, foreignMessage, makeAsker, say, bad, applyEnvFile,
};
