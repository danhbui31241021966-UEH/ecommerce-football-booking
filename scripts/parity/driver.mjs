// Trình điều khiển dùng chung cho các phép đo mock/backend: cùng một lời gọi (method, path, {query, body}) chạy
// được trên bản mock (js/api-mock.js nạp trong Node, localStorage giả) hoặc trên backend (fetch + cookie + CSRF).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PASSWORD = 'Matkhau@123';

export async function makeMock() {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const realFetch = globalThis.fetch;
  // loadSeeds đọc /mock/*.json: trả từ đĩa.
  globalThis.fetch = async (url, ...rest) => {
    const m = /^\/?(mock\/[\w.-]+\.json)$/.exec(String(url).replace(/^\.\//, '').replace(/^\/(?=mock)/, ''));
    if (m) { const f = path.join(ROOT, m[1]); return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; }
    return realFetch(url, ...rest);
  };
  const mod = await import(pathToFileURL(path.join(ROOT, 'js/api-mock.js')).href);
  const csrf = async () => (await mod.handle('GET', '/api/auth/csrf', {})).csrfToken;
  const sessions = new Map(); // tên -> userId đã đăng nhập (mock chỉ có một phiên: đổi người = đăng nhập lại)
  let current = null;
  return {
    kind: 'mock',
    mod,
    async call(who, method, p, { query, body } = {}) {
      if (who !== current) {
        current = who;
        await mod.handle('POST', '/api/auth/logout', { body: {} }, await csrf());
        const cred = sessions.get(who);
        if (cred) await mod.handle('POST', '/api/auth/login', { body: cred }, await csrf());
      }
      try {
        const data = await mod.handle(method, p, { query: query || {}, body }, method === 'GET' ? undefined : await csrf());
        return { status: 200, data };
      } catch (e) {
        return { status: e.status ?? 0, data: { error: e.message } };
      }
    },
    async login(who, identifier) {
      sessions.set(who, { identifier, password: PASSWORD });
      current = null;
      const r = await this.call(who, 'GET', '/api/auth/me');
      if (!r.data?.user && !r.data?.id) throw new Error(`mock: đăng nhập ${identifier} không được: ${JSON.stringify(r)}`);
    },
    async guest(who = 'guest') { sessions.delete(who); current = null; },
    async reset() { await mod.proto.resetDemo(); },
    async advance(min) { await mod.proto.advanceClock(min); },
    async now() { return (await mod.proto.state()).now; },
  };
}

export function makeReal(base) {
  const jars = new Map(); // tên -> { cookie, csrf }
  const jar = (who) => jars.get(who) || jars.set(who, { cookie: '', csrf: null }).get(who);
  const raw = async (who, method, p, { query, body } = {}) => {
    const j = jar(who);
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query || {})) if (v !== '' && v != null) qs.set(k, v);
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (method !== 'GET') {
      if (!j.csrf) { const c = await raw(who, 'GET', '/api/auth/csrf'); j.csrf = c.data.csrfToken; }
      headers['x-csrf-token'] = j.csrf;
    }
    if (j.cookie) headers.cookie = j.cookie;
    const res = await fetch(base + p + (qs.size ? `?${qs}` : ''), { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    const set = res.headers.getSetCookie?.() || [];
    if (set.length) j.cookie = set.map((s) => s.split(';')[0]).join('; ');
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, headers: res.headers };
  };
  return {
    kind: 'real',
    base,
    call: raw,
    async login(who, identifier) {
      jars.delete(who);
      const r = await raw(who, 'POST', '/api/auth/login', { body: { identifier, password: PASSWORD } });
      if (r.status !== 200) throw new Error(`real: đăng nhập ${identifier} → ${r.status} ${JSON.stringify(r.data)}`);
      jar(who).csrf = null;
    },
    async guest(who = 'guest') { jars.delete(who); },
    async reset() { const r = await raw('dev', 'POST', '/api/dev/reset-demo'); jars.delete('dev'); return r; },
    async advance(min) { return raw('dev', 'POST', '/api/dev/clock', { body: { minutes: min } }); },
    async now() { const r = await raw('dev', 'GET', '/api/dev/state'); return r.status === 200 ? r.data.now : (await raw('dev', 'GET', '/api/meta')).data.now; },
  };
}
