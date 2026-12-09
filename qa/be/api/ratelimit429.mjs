// Mục 5: trần sai mật khẩu theo (tài khoản, mạng) trên tài khoản QA KHÔNG phải mẫu. Đọc thông tin từ qa/be/secret/qa-account.txt; không in mật khẩu.
import fs from 'node:fs';
import path from 'node:path';
import { Sess, SECRET } from './lib.mjs';
const kv = Object.fromEntries(fs.readFileSync(path.join(SECRET, 'qa-account.txt'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const s = new Sess('anon-429'); s.file = '/dev/null'; s.save = () => {};
await s.fetchCsrf();
console.log('bắt đầu', new Date().toISOString());
let first429 = null;
for (let i = 1; i <= 14; i++) {
  const r = await s.post('/api/auth/login', { identifier: kv.identifier, password: 'Sai-mat-khau-' + i });
  const h = ['retry-after', 'ratelimit', 'ratelimit-policy'].map((k) => `${k}=${r.headers.get(k)}`).join(' ');
  console.log(i, r.status, r.text.slice(0, 140), h);
  if (r.status === 429) { first429 = i; break; }
}
console.log('lần bị chặn đầu tiên:', first429);
const ok = await s.post('/api/auth/login', { identifier: kv.identifier, password: kv.password });
console.log('mật khẩu đúng khi đang bị chặn ->', ok.status, ok.text.slice(0, 140), 'retry-after=' + ok.headers.get('retry-after'));
console.log('kết thúc', new Date().toISOString());
