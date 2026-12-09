// Client HTTP tối giản cho QA backend: cookie jar mỗi vai trò nằm ở qa/be/secret/<tên>.json (bị git bỏ qua).
// Mật khẩu chỉ là mật khẩu mẫu công khai. Chạy: node qa/be/api/<script>.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE = process.env.QA_BASE || 'http://127.0.0.1:3041';
export const SECRET = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'secret');
export const DEMO_PW = 'Matkhau@123';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Sess {
  constructor(name) { this.name = name; this.file = path.join(SECRET, `${name}.json`); this.cookie = ''; this.csrf = ''; this.calls = 0; this.load(); }
  load() { try { Object.assign(this, JSON.parse(fs.readFileSync(this.file, 'utf8'))); } catch {} }
  save() { fs.writeFileSync(this.file, JSON.stringify({ cookie: this.cookie, csrf: this.csrf }), { mode: 0o600 }); }
  eat(res) {
    for (const c of res.headers.getSetCookie?.() ?? []) { const kv = c.split(';')[0]; if (kv.startsWith('fb.sid=')) this.cookie = kv; }
  }
  // Thử lại khi đứt kết nối ngắn (đổi image).
  async req(method, url, body, { headers = {}, csrf = true, raw = false, retry = 4 } = {}) {
    const h = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (csrf && method !== 'GET' && method !== 'HEAD' && this.csrf && !('x-csrf-token' in h)) h['x-csrf-token'] = this.csrf;
    if (body !== undefined && !raw) h['content-type'] ||= 'application/json';
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(BASE + url, { method, headers: h, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), redirect: 'manual' });
        this.eat(res);
        const text = await res.text();
        let json; try { json = JSON.parse(text); } catch {}
        return { status: res.status, json, text, headers: res.headers };
      } catch (e) { if (i >= retry) return { status: 0, text: String(e.cause?.code || e.message), headers: new Headers() }; await sleep(3000); }
    }
  }
  get(u, o) { return this.req('GET', u, undefined, o); }
  post(u, b = {}, o) { return this.req('POST', u, b, o); }
  put(u, b = {}, o) { return this.req('PUT', u, b, o); }
  del(u, o) { return this.req('DELETE', u, undefined, o); }
  async fetchCsrf() { const r = await this.get('/api/auth/csrf'); this.csrf = r.json?.csrfToken || ''; this.save(); return r; }
  async me() { return (await this.get('/api/auth/me')).json?.user || null; }
  // Dùng lại jar nếu còn hiệu lực; chỉ đăng nhập khi chưa có phiên (tiết kiệm lượt đăng nhập).
  async ensure(email, pw = DEMO_PW) {
    if (this.cookie) { const u = await this.me(); if (u && u.email === email) { if (!this.csrf) await this.fetchCsrf(); return u; } }
    this.cookie = ''; this.csrf = '';
    await this.fetchCsrf();
    const r = await this.post('/api/auth/login', { identifier: email, password: pw });
    if (r.status !== 200) throw new Error(`login ${email} -> ${r.status} ${r.text.slice(0, 120)}`);
    await this.fetchCsrf();
    return r.json.user;
  }
}
export const USERS = { khach1: 'khach1@datsan.local', khach2: 'khach2@datsan.local', khach3: 'khach3@datsan.local', chusan1: 'chusan1@datsan.local', chusan2: 'chusan2@datsan.local' };
export async function login(names) { const out = {}; for (const n of names) { out[n] = new Sess(n); out[n].user = await out[n].ensure(USERS[n]); } return out; }
// Phiên admin do lead cấp (chỉ đọc). Không in cookie.
export function adminSess() {
  const s = new Sess('admin'); s.cookie = '';
  const txt = fs.readFileSync(path.join(SECRET, 'admin.jar'), 'utf8');
  for (const l of txt.split('\n')) { const p = l.replace(/^#HttpOnly_/, '').split('\t'); if (p[5] === 'fb.sid') s.cookie = `fb.sid=${p[6]}`; }
  return s;
}
