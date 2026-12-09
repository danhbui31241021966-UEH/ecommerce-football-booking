// Sau khi bị 429: chờ tới hết cửa sổ rồi đăng nhập ĐÚNG một lần (không thêm lượt sai). Lưu cookie jar tài khoản QA ở qa/be/secret/qa.json.
import fs from 'node:fs';
import path from 'node:path';
import { Sess, SECRET, sleep } from './lib.mjs';
const kv = Object.fromEntries(fs.readFileSync(path.join(SECRET, 'qa-account.txt'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const target = Date.parse(process.argv[2]); // ISO thời điểm thử đầu tiên
await sleep(Math.max(0, target - Date.now()));
const s = new Sess('qa'); await s.fetchCsrf();
for (let i = 1; i <= 3; i++) {
  const r = await s.post('/api/auth/login', { identifier: kv.identifier, password: kv.password });
  console.log(new Date().toISOString(), 'đăng nhập đúng lần', i, '->', r.status, r.status === 200 ? '(ok)' : r.text.slice(0, 120), 'retry-after=' + r.headers.get('retry-after'));
  if (r.status === 200) { await s.fetchCsrf(); console.log('user id/role:', r.json.user.id, r.json.user.role); break; }
  if (r.status !== 429) break;
  await sleep(Math.min(120, Number(r.headers.get('retry-after') || 60)) * 1000 + 1000);
}
