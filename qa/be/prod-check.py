# Kiểm sau khi mở web thật: chỉ đọc. Không đặt đơn, không đăng ký, không gửi thư.
# Lệnh ghi duy nhất được gửi là các lệnh PHẢI bị từ chối: sửa sân kèm trường ngân hàng với đúng giá trị đang có,
# và lệnh sai vai trên id không tồn tại. Mật khẩu admin lấy từ biến môi trường GGO_ADMIN_PW, không in ra.
import json, os, sys, time, urllib.request, urllib.error, http.cookiejar

B = os.environ.get('QA_BASE', 'https://ggo.srv1741374.hstgr.cloud')
DEMO_PW = 'Matkhau@123'  # mật khẩu mẫu công khai
rows = []


def P(*a):
    print(*a); sys.stdout.flush()


class S:
    def __init__(self, name):
        self.name = name
        self.cj = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cj))
        self.tok = None

    def raw(self, method, path, body=None, tok=True):
        h = {'Accept': 'application/json', 'User-Agent': 'qa-check'}
        if body is not None: h['Content-Type'] = 'application/json'
        if method != 'GET' and tok:
            if not self.tok: self.tok = self.raw('GET', '/api/auth/csrf')[1].get('csrfToken')
            h['X-CSRF-Token'] = self.tok
        r = urllib.request.Request(B + path, method=method, headers=h, data=json.dumps(body).encode() if body is not None else None)
        try:
            x = self.op.open(r, timeout=30); st, raw, hd = x.status, x.read(), x.headers
        except urllib.error.HTTPError as e:
            st, raw, hd = e.code, e.read(), e.headers
        try: j = json.loads(raw)
        except Exception: j = None
        return st, j, hd

    def get(self, path): return self.raw('GET', path)

    def login(self, identifier, pw):
        st, j, _ = self.raw('POST', '/api/auth/login', {'identifier': identifier, 'password': pw})
        self.tok = None
        return st


def check(who, what, expect, st, note=''):
    ok = st in expect
    rows.append((who, what, '/'.join(map(str, expect)), st, ok))
    P(('ĐẠT ' if ok else 'LỖI ') + f'{who} | {what} | mong {"/".join(map(str, expect))} | được {st} {note}')


P('==', B, time.strftime('%Y-%m-%d %H:%M:%S'))
anon = S('anon')

# 1. Công khai: meta, header, đường phải 404
st, meta, hd = anon.get('/api/meta')
P('meta:', st, 'now', meta.get('now'), '| mailEnabled', meta.get('mailEnabled'), '| demo', [(a.get('role'), a.get('email')) for a in ((meta.get('demoAccounts') or {}).get('accounts') if isinstance(meta.get('demoAccounts'), dict) else meta.get('demoAccounts') or [])])
st, _, hd = anon.raw('GET', '/')
P('trang chủ:', st)
for k in ('strict-transport-security', 'x-frame-options', 'x-content-type-options', 'content-security-policy', 'referrer-policy', 'x-powered-by', 'server'):
    P('  header', k + ':', (hd.get(k) or '(không có)')[:110])
for path in ('/mock/users.json', '/mock/venues.json', '/styleguide', '/styleguide.html', '/.env', '/.git/config', '/package.json', '/api/dev/state', '/api/dev/mails', '/src/app.js', '/docs/PRD.md', '/qa/be/prod-check.py', '/e2e/lib.mjs'):
    check('anon', 'GET ' + path, [404], anon.get(path)[0])
st, _, hd = anon.get('/api/auth/csrf')
P('  Set-Cookie phiên:', '; '.join(p.strip() for p in (hd.get('set-cookie') or '').split(';')[1:]) or '(không đặt cookie ở bước này)')

# 2. Chưa đăng nhập: route kín phải 401
for path in ('/api/bookings/mine', '/api/bookings/1', '/api/notifications', '/api/owner/venues', '/api/owner/bookings', '/api/owner/requests', '/api/admin/users', '/api/admin/bookings', '/api/admin/logs', '/api/waitlist/mine'):
    check('anon', 'GET ' + path, [401], anon.get(path)[0])
# Trạng thái email cho người chưa đăng nhập: thiết kế trả 200 với dữ liệu rỗng, không phải 401.
st, j, _ = anon.get('/api/auth/email')
check('anon', 'GET /api/auth/email trả trạng thái rỗng', [200], st, '| ' + json.dumps(j, ensure_ascii=False)[:80])
if st == 200 and (j or {}).get('email') is not None: rows.append(('anon', 'GET /api/auth/email lộ email', 'null', st, False))
check('anon', 'POST /api/bookings (có token CSRF, không phiên)', [401], anon.raw('POST', '/api/bookings', {'courtId': 99999999, 'date': '2026-12-10', 'start': '08:00'})[0])
check('anon', 'POST /api/bookings (không token)', [403], anon.raw('POST', '/api/bookings', {'courtId': 99999999}, tok=False)[0])

# 3. Đăng nhập (chỉ để đọc)
sess = {}
for name in ('khach1', 'chusan1', 'chusan2'):
    s = S(name); st = s.login(f'{name}@datsan.local', DEMO_PW); sess[name] = s
    P('đăng nhập', name, st)
adm = S('admin')
st = adm.login('admin@datsan.local', DEMO_PW)
check('admin', 'đăng nhập bằng mật khẩu mẫu', [401], st)
pw = os.environ.get('GGO_ADMIN_PW', '').strip()
adm = S('admin')
P('đăng nhập admin (mật khẩu thật):', adm.login('admin@datsan.local', pw) if pw else 'bỏ qua (không có mật khẩu)')

# 4. Số liệu
now = meta['now']; today = now[:10]
st, users, _ = adm.get('/api/admin/users')
if st == 200:
    us = users.get('items', users) if isinstance(users, dict) else users
    by = {}
    for u in us: by[u.get('role')] = by.get(u.get('role'), 0) + 1
    P('người dùng:', len(us), by, '| bị khóa:', sum(1 for u in us if u.get('isActive') in (0, False)))
tot = adm.get('/api/admin/bookings?withTotal=1')[1] or {}
P('tổng đơn:', tot.get('total'))
bys = {}
for s_ in ('pending', 'confirmed', 'completed', 'no_show', 'cancelled', 'rejected', 'expired', 'matching', 'transferred'):
    bys[s_] = (adm.get(f'/api/admin/bookings?status={s_}&withTotal=1')[1] or {}).get('total')
P('theo trạng thái:', bys, '| cộng:', sum(v or 0 for v in bys.values()))
day = {}
for d in (today,):
    for s_ in ('pending', 'confirmed', 'completed', 'expired', 'cancelled'):
        day[s_] = (adm.get(f'/api/admin/bookings?date={d}&status={s_}&withTotal=1')[1] or {}).get('total')
P('hôm nay', today, day)
exp = adm.get('/api/admin/bookings?status=expired&withTotal=1')[1] or {}
recent = [b for b in exp.get('items', []) if (b.get('expiresAt') or '') > now[:8] + '%02d' % (int(now[8:10]) - 1) + now[10:]]
P('hết hạn trong 24 giờ qua (trong 200 đơn mới nhất):', len(recent))
pend = adm.get('/api/admin/bookings?status=pending&withTotal=1')[1] or {}
P('chờ đồng ý đã qua giờ bắt đầu:', sum(1 for b in pend.get('items', []) if b['startAt'] < now))
conf_unpaid = None
for name in ('chusan1', 'chusan2'):
    s = sess[name]
    vs = s.get('/api/owner/venues')[1]
    p_ = s.get('/api/owner/bookings?status=pending&withTotal=1')[1]
    t_ = s.get(f'/api/owner/bookings?date={today}&withTotal=1')[1]
    n_ = s.get('/api/notifications')[1]
    items = n_.get('items', []) if isinstance(n_, dict) else n_
    ts = [i['createdAt'] for i in items]
    P(name, '| sân:', len(vs), '| bankLocked:', sorted(set(str(v.get('bankLocked')) for v in vs)), '| chờ đồng ý:', (p_ or {}).get('total'),
      '| đơn hôm nay:', (t_ or {}).get('total'), '| thông báo:', len(items), 'chưa đọc:', n_.get('unread') if isinstance(n_, dict) else '?', '| mới nhất trước:', ts == sorted(ts, reverse=True))
k = sess['khach1']
mine = k.get('/api/bookings/mine')[1]; mine = mine.get('items', mine) if isinstance(mine, dict) else mine
up = [b for b in mine if b['startAt'] > now and b['status'] in ('confirmed', 'pending', 'matching')]
P('khach1 | đơn:', len(mine), '| sắp tới:', len(up), '| sắp tới đã trả:', [(b['code'], b['startAt'][5:16]) for b in up if b['paymentStatus'] == 'paid'],
  '| đã đá:', sum(1 for b in mine if b['status'] == 'completed'))
n_ = k.get('/api/notifications')[1]; items = n_.get('items', [])
ts = [i['createdAt'] for i in items]
P('khach1 | thông báo:', len(items), 'chưa đọc:', n_.get('unread'), '| mới nhất trước:', ts == sorted(ts, reverse=True))
pub = {}
for nm, path in (('kèo', '/api/matches'), ('pass', '/api/transfers'), ('giải', '/api/leagues'), ('sân', '/api/venues')):
    j = anon.get(path)[1]
    lst = j if isinstance(j, list) else (j.get('items') or j.get('venues') or j.get('matches') or j.get('transfers') or j.get('leagues') or [])
    pub[nm] = len(lst)
P('công khai:', pub)

# 5. Thông báo có gắn đơn: đơn có thuộc sân của người nhận không
for name in ('chusan1', 'chusan2'):
    s = sess[name]
    my = {v['id'] for v in s.get('/api/owner/venues')[1]}
    n_ = s.get('/api/notifications')[1]; bad = []; cnt = 0
    for i in n_.get('items', []):
        if i.get('bookingId'):
            cnt += 1
            st, b, _ = s.get(f"/api/bookings/{i['bookingId']}")
            if st != 200 or b.get('venueId') not in my: bad.append((i['id'], i['bookingId'], st))
            if i['id'] in (6, 8): P('  thông báo id', i['id'], 'của', name, '→ đơn', i['bookingId'], 'mở được:', st, '| trạng thái đơn:', (b or {}).get('status'), (b or {}).get('refundStatus'), '|', i['message'][:70])
    P(name, '| thông báo có gắn đơn:', cnt, '| trỏ sai chủ:', bad)

# 6. Người này không đọc được của người kia (chỉ GET)
c1 = sess['chusan1'].get('/api/owner/bookings?withTotal=1')[1]['items'][0]
c2 = sess['chusan2'].get('/api/owner/bookings?withTotal=1')[1]['items'][0]
other = [b for b in (adm.get('/api/admin/bookings?status=completed&withTotal=1')[1] or {}).get('items', []) if b.get('customerName') != 'Lê Minh Khách']
v1 = sess['chusan1'].get('/api/owner/venues')[1][0]['id']; v2 = sess['chusan2'].get('/api/owner/venues')[1][0]['id']
if other: check('khach1', f"GET đơn của khách khác (id {other[0]['id']})", [404], k.get(f"/api/bookings/{other[0]['id']}")[0])
for path in ('/api/owner/venues', '/api/owner/bookings', '/api/owner/requests', '/api/admin/users', '/api/admin/bookings', '/api/admin/logs', f'/api/owner/venues/{v1}/schedule?date={today}'):
    check('khach1', 'GET ' + path, [403], k.get(path)[0])
check('chusan2', f"GET đơn của sân chusan1 (id {c1['id']})", [403, 404], sess['chusan2'].get(f"/api/bookings/{c1['id']}")[0])
check('chusan1', f"GET đơn của sân chusan2 (id {c2['id']})", [403, 404], sess['chusan1'].get(f"/api/bookings/{c2['id']}")[0])
check('chusan2', f'GET lịch sân {v1} của chusan1', [403, 404], sess['chusan2'].get(f'/api/owner/venues/{v1}/schedule?date={today}')[0])
check('chusan1', f'GET lịch sân {v2} của chusan2', [403, 404], sess['chusan1'].get(f'/api/owner/venues/{v2}/schedule?date={today}')[0])
st, j, _ = sess['chusan2'].get(f'/api/owner/bookings?venueId={v1}&withTotal=1')
check('chusan2', f'GET danh sách đơn lọc venueId={v1} (của chusan1): không được có đơn', [200, 403, 404], st, f"| số đơn trả về: {len((j or {}).get('items', [])) if st == 200 else '-'}")
for name in ('chusan1', 'chusan2'):
    for path in ('/api/admin/users', '/api/admin/bookings', '/api/admin/logs', '/api/bookings/mine', '/api/waitlist/mine'):
        check(name, 'GET ' + path, [403], sess[name].get(path)[0])
for path in ('/api/owner/venues', '/api/owner/bookings', '/api/bookings/mine'):
    check('admin', 'GET ' + path, [403], adm.get(path)[0])
# lệnh ghi sai vai trên id không tồn tại: không thể đổi dữ liệu dù quyền hỏng
check('khach1', 'POST /api/owner/bookings/99999999/approve', [403], k.raw('POST', '/api/owner/bookings/99999999/approve', {})[0])
check('khach1', 'POST /api/admin/users/99999999/active', [403], k.raw('POST', '/api/admin/users/99999999/active', {'active': False})[0])
check('chusan2', 'POST /api/admin/users/99999999/active', [403], sess['chusan2'].raw('POST', '/api/admin/users/99999999/active', {'active': False})[0])
check('chusan2', 'POST /api/bookings/99999999/cancel (route của khách)', [403], sess['chusan2'].raw('POST', '/api/bookings/99999999/cancel', {})[0])
check('admin', 'POST /api/owner/bookings/99999999/approve', [403], adm.raw('POST', '/api/owner/bookings/99999999/approve', {})[0])

# 7. Khóa nơi nhận tiền: gửi lại đúng giá trị đang có, phải 403
for name in ('chusan2', 'chusan1'):
    s = sess[name]; v = s.get('/api/owner/venues')[1][0]
    bank = {f: v[f] for f in ('bankBin', 'bankAccount', 'bankAccountName')}
    st, j, _ = s.raw('PUT', f"/api/owner/venues/{v['id']}", bank)
    check(name, f"PUT /api/owner/venues/{v['id']} kèm ba trường ngân hàng (giá trị cũ)", [403], st, '| ' + str((j or {}).get('error'))[:70])
    st, j, _ = s.raw('PUT', f"/api/owner/venues/{v['id']}", {'bankAccount': v['bankAccount']})
    check(name, f"PUT /api/owner/venues/{v['id']} chỉ bankAccount (giá trị cũ)", [403], st)
    v2_ = [x for x in s.get('/api/owner/venues')[1] if x['id'] == v['id']][0]
    P('  đọc lại sân', v['id'], 'ngân hàng không đổi:', all(v2_[f] == v[f] for f in bank))
st, j, _ = sess['khach1'].raw('PUT', '/api/auth/email', {'email': 'khong-hop-le'})
check('khach1', 'PUT /api/auth/email (email không hợp lệ, không thể gửi thư)', [403], st, '| ' + str((j or {}).get('error'))[:60])

bad = [r for r in rows if not r[4]]
P(f'== {len(rows)} lệnh kiểm, LỖI = {len(bad)}', time.strftime('%H:%M:%S'))
for r in bad: P('   ', r)
