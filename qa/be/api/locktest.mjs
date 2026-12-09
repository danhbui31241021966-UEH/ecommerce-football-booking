// Mục 4: khóa tài khoản QA (id 19, KHÔNG phải mẫu) bằng phiên admin; xem phiên đang mở, đăng nhập mới, rồi MỞ KHÓA lại. Dùng jar qa/be/secret/qa.json từ ratelimit-release.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { Sess, SECRET, adminSess } from './lib.mjs';
const kv = Object.fromEntries(fs.readFileSync(path.join(SECRET, 'qa-account.txt'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const s = new Sess('qa'); const me0 = await s.me(); if (!me0 || me0.id !== 19) throw new Error('phiên QA không dùng được: ' + JSON.stringify(me0));
const a = adminSess(); await a.fetchCsrf();
log('tài khoản', me0.id, me0.role, '(đang mở phiên)');
const probe = async (label, sess) => { const me = await sess.get('/api/auth/me'); const n = await sess.get('/api/notifications'); const w = await sess.post('/api/notifications/read-all', {}); log(label, '| /me:', me.status, JSON.stringify(me.json), '| GET notifications:', n.status, '| POST read-all:', w.status, w.text.slice(0, 60)); };
let unlocked = false;
try {
  const lk = await a.post('/api/admin/users/19/active', { active: false }); log('admin KHÓA id 19 ->', lk.status, lk.text);
  await probe('phiên đang mở, ngay sau khóa', s);
  const fresh = new Sess('qa-new'); fresh.file = '/dev/null'; fresh.save = () => {}; await fresh.fetchCsrf();
  const li = await fresh.post('/api/auth/login', { identifier: kv.identifier, password: kv.password }); log('đăng nhập MỚI khi bị khóa (mật khẩu đúng) ->', li.status, li.text.slice(0, 140));
} catch (e) { log('lỗi', e.message); }
finally {
  const ul = await a.post('/api/admin/users/19/active', { active: true }); unlocked = ul.status === 200; log('admin MỞ KHÓA id 19 ->', ul.status, ul.text);
}
const users = (await a.get('/api/admin/users')).json.find((u) => u.id === 19); log('id 19 isActive sau mở khóa:', users?.isActive, users?.role);
await probe('phiên CŨ sau mở khóa', s);
const f2 = new Sess('qa2'); f2.file = '/dev/null'; f2.save = () => {}; await f2.fetchCsrf();
const l2 = await f2.post('/api/auth/login', { identifier: kv.identifier, password: kv.password }); log('đăng nhập MỚI sau mở khóa ->', l2.status, l2.status === 200 ? JSON.stringify({ id: l2.json.user.id, role: l2.json.user.role }) : l2.text.slice(0, 120));
if (!unlocked) log('!!! MỞ KHÓA THẤT BẠI: dừng và báo lead');
