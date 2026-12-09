const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { mountStatic, staticEntries, redirectsFile, headersFile, nginxRedirects, nginxHeaders, writeDist, REDIRECTS, SECURITY_HEADERS } = require('../src/static-site');

async function withServer(fn) {
  const app = express();
  mountStatic(app);
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise((r) => server.close(r)); }
}
const get = (base, p) => fetch(base + p, { redirect: 'manual' });

test('gốc repo chỉ phục vụ file tĩnh của trang, không lộ mã nguồn, cấu hình hay tài liệu', async () => {
  await withServer(async (base) => {
    for (const p of ['/src/app.js', '/.env', '/.env.example', '/package.json', '/package-lock.json', '/db/schema.sql', '/tests/static-site.test.js', '/e2e/seo.mjs', '/scripts/pages-deploy.mjs', '/docs/PRD.md', '/README.md', '/node_modules/express/package.json', '/functions/api/[[path]].js', '/data/venues-hcm.json', '/.git/config', '/css/../.env', '/images/..%2F.env']) {
      const r = await get(base, p);
      assert.equal(r.status, 404, `${p} phải là 404`);
    }
  });
});

test('trang chính và tài nguyên tĩnh trả 200', async () => {
  await withServer(async (base) => {
    for (const p of ['/', '/products', '/product-detail', '/cart', '/about', '/css/app.css', '/js/api.js', '/images/favicon.svg', '/fonts/fonts.css', '/robots.txt', '/sitemap.xml', '/favicon.ico']) {
      assert.equal((await get(base, p)).status, 200, `${p} phải là 200`);
    }
  });
});

test('bản backend không phục vụ /mock/ (lộ danh sách tài khoản mẫu), bản tĩnh thì có', async () => {
  await withServer(async (base) => {
    for (const p of ['/mock/users.json', '/mock/venues.json', '/mock/', '/mock/meta.json']) assert.equal((await get(base, p)).status, 404, `${p} phải là 404`);
  });
  assert.ok(staticEntries().includes('mock'), 'bản tĩnh vẫn mang mock/ cho chế độ mock');
  const proto = express();
  mountStatic(proto, undefined, { serveMock: true });
  const s = await new Promise((r) => { const x = proto.listen(0, '127.0.0.1', () => r(x)); });
  try {
    assert.equal((await get(`http://127.0.0.1:${s.address().port}`, '/mock/users.json')).status, 200, 'máy chủ của bản mock vẫn phục vụ /mock/');
  } finally {
    s.close();
  }
});

test('/styleguide: bản chạy thật (production) trả 404 cả dạng .html; bản mock/prototype và Express ngoài production vẫn phục vụ', async () => {
  const serve = async (opts, fn) => {
    const app = express();
    mountStatic(app, undefined, opts);
    const server = await new Promise((resolve) => { const x = app.listen(0, '127.0.0.1', () => resolve(x)); });
    try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise((r) => server.close(r)); }
  };
  await serve({ hidePages: ['styleguide'] }, async (base) => {
    for (const p of ['/styleguide', '/styleguide.html', '/styleguide/']) assert.equal((await get(base, p)).status, 404, `${p} phải là 404`);
    assert.equal((await get(base, '/about')).status, 200, 'trang khác vẫn phục vụ');
  });
  await serve({}, async (base) => assert.equal((await get(base, '/styleguide')).status, 200));
  // Nối công tắc thật: app dựng ở production không phục vụ, app ngoài production có phục vụ.
  const h = require('./helpers');
  const prod = await h.startApp({ production: true });
  const dev = await h.startApp({ production: false });
  try {
    for (const p of ['/styleguide', '/styleguide.html']) assert.equal((await get(prod.base, p)).status, 404, `production ${p}`);
    assert.equal((await get(dev.base, '/styleguide')).status, 200);
  } finally {
    await prod.close(); await dev.close(); await h.closeAll();
  }
});

test('đường dẫn đuôi .html, dấu gạch cuối và /index chuyển 308 sang dạng sạch, giữ query (giống bản tĩnh đang chạy)', async () => {
  await withServer(async (base) => {
    for (const [from, to] of [['/index.html', '/'], ['/index', '/'], ['/products.html', '/products'], ['/product-detail.html?id=1', '/product-detail?id=1'], ['/cart.html', '/cart'], ['/products/', '/products'], ['/login.html?next=%2Fcart', '/login?next=%2Fcart']]) {
      const r = await get(base, from);
      assert.equal(r.status, 308, from);
      assert.equal(r.headers.get('location'), to, from);
    }
    assert.equal((await get(base, '/nope.html')).status, 404);
  });
});

test('link cũ chuyển hướng 301 sang link mới và giữ query', async () => {
  await withServer(async (base) => {
    const cases = [['/venues.html', '/products'], ['/venues?date=2026-11-05&fieldType=7', '/products?date=2026-11-05&fieldType=7'], ['/venue.html?id=12&date=2026-11-05', '/product-detail?id=12&date=2026-11-05'], ['/venue?id=3', '/product-detail?id=3'], ['/img/pitch-1.svg', '/images/pitch-1.svg'], ['/img/photos/hero-1920.jpg', '/images/photos/hero-1920.jpg']];
    for (const [from, to] of cases) {
      const r = await get(base, from);
      assert.equal(r.status, 301, from);
      assert.equal(r.headers.get('location'), to, from);
    }
  });
});

test('danh sách tĩnh không chứa thư mục không phải trang, và _redirects khớp bảng chuyển hướng', () => {
  const names = staticEntries();
  for (const bad of ['src', 'db', 'tests', 'e2e', 'docs', 'scripts', 'node_modules', 'functions', 'data', '.env', 'package.json', 'README.md']) assert.ok(!names.includes(bad), bad);
  for (const must of ['index.html', 'products.html', 'product-detail.html', 'cart.html', 'about.html', 'css', 'images']) assert.ok(names.includes(must), must);
  assert.equal(redirectsFile().trim().split('\n').length, REDIRECTS.length);
});

test('bản tĩnh dựng cho Pages/Docker chỉ có file trang, chạy dữ liệu mẫu, kèm _redirects và 404', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ggo-dist-'));
  try {
    writeDist(out);
    const names = fs.readdirSync(out).sort();
    assert.deepEqual(names, [...staticEntries(), '_redirects', '_headers', '404.html'].sort());
    for (const n of ['.env', 'src', 'db', 'functions', 'package.json', 'node_modules', 'docs']) assert.ok(!names.includes(n), n);
    assert.match(fs.readFileSync(path.join(out, 'js/mode.js'), 'utf8'), /SERVED_BY_API = false/);
    assert.equal(fs.readFileSync(path.join(out, '_redirects'), 'utf8'), redirectsFile());
    assert.equal(fs.readFileSync(path.join(out, '_headers'), 'utf8'), headersFile());
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) assert.ok(fs.readFileSync(path.join(out, '_headers'), 'utf8').includes(`${name}: ${value}`));
    assert.throws(() => writeDist(out), /không rỗng/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('header nginx sinh từ cùng chính sách bảo mật của bản Pages và được nạp ở mức server', () => {
  const conf = fs.readFileSync(path.join(__dirname, '../deploy/static/nginx.conf'), 'utf8');
  assert.match(conf, /^  include \/etc\/nginx\/ggo\/headers\.conf;$/m);
  const docker = fs.readFileSync(path.join(__dirname, '../deploy/static/Dockerfile'), 'utf8');
  assert.match(docker, /--nginx-headers headers\.conf/);
  assert.match(docker, /COPY --from=build \/app\/headers\.conf \/etc\/nginx\/ggo\/headers\.conf/);
  const generated = nginxHeaders();
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) assert.ok(generated.includes(`add_header ${name} "${value}" always;`), name);
});

test('bảng chuyển hướng nginx có đủ mọi link cũ, 301 và giữ query', () => {
  const conf = nginxRedirects();
  for (const r of REDIRECTS) assert.ok(conf.includes(r.from.replace(/\*$/, '')), r.from);
  assert.match(conf, /location = \/venues\.html \{ return 301 \/products\$is_args\$args; \}/);
  assert.match(conf, /location \^~ \/img\/ \{ rewrite \^\/img\/\(\.\*\)\$ \/images\/\$1 permanent; \}/);
});

test('bản chuyển hướng của Pages: mọi đường dẫn sang cùng đường dẫn trên VPS, 301, khác host Pages, chỉ một file', () => {
  const { redirectOnlyFiles, writeRedirectDist } = require('../src/static-site');
  const VPS = 'https://ggo.srv1741374.hstgr.cloud';
  const files = redirectOnlyFiles(VPS);
  assert.deepEqual(Object.keys(files), ['_redirects']);
  assert.equal(redirectOnlyFiles(`${VPS}/`)._redirects, files._redirects, 'dấu / cuối được chấp nhận');
  const rules = files._redirects.trim().split('\n');
  assert.equal(rules.length, 1);
  // Pages thay :splat bằng phần đuôi và tự giữ query; "/*" khớp cả "/" nên đích luôn là URL tuyệt đối trên VPS.
  assert.equal(rules[0], `/* ${VPS}/:splat 301`);
  const dest = new URL(rules[0].split(' ')[1].replace(':splat', 'products'));
  assert.equal(dest.host, 'ggo.srv1741374.hstgr.cloud');
  assert.notEqual(dest.host, 'ggo-datsan.pages.dev');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ggo-redir-'));
  try {
    writeRedirectDist(out, VPS);
    assert.deepEqual(fs.readdirSync(out), ['_redirects']);
    assert.throws(() => writeRedirectDist(out, VPS), /không rỗng/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('đích chuyển hướng phải là https và chỉ gồm origin', () => {
  const { redirectOnlyFiles } = require('../src/static-site');
  for (const bad of ['http://ggo.srv1741374.hstgr.cloud', 'ggo.srv1741374.hstgr.cloud', '', 'https://ggo.srv1741374.hstgr.cloud/app', 'https://ggo.srv1741374.hstgr.cloud/?a=1', 'https://u:p@ggo.srv1741374.hstgr.cloud', 'ftp://x.example']) {
    assert.throws(() => redirectOnlyFiles(bad), /đích chuyển hướng/, JSON.stringify(bad));
  }
});
