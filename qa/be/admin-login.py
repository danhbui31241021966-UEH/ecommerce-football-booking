# Đăng nhập admin trên bản thử, lưu phiên vào qa/be/secret/ (không commit). Mật khẩu lấy từ biến môi trường, không in ra.
import os, json, urllib.request, http.cookiejar
pw = os.environ.get('GGO_ADMIN_PW', '').strip()
assert pw, 'không đọc được mật khẩu'
cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
B = 'http://127.0.0.1:3041'
def fix():
    for c in cj: c.secure = False
tok = json.load(op.open(B + '/api/auth/csrf'))['csrfToken']; fix()
r = urllib.request.Request(B + '/api/auth/login', data=json.dumps({'identifier': 'admin@datsan.local', 'password': pw}).encode(), headers={'Content-Type': 'application/json', 'X-CSRF-Token': tok})
try:
    x = op.open(r); j = json.load(x); print('đăng nhập admin:', x.status, (j.get('user') or j).get('role'))
except urllib.error.HTTPError as e:
    print('LỖI', e.code); raise SystemExit(1)
fix()
c = [c for c in cj if c.name == 'fb.sid'][0]
json.dump({'cookie': f'{c.name}={c.value}'}, open('qa/be/secret/admin.json', 'w'))
open('qa/be/secret/admin.jar', 'w').write("# Netscape HTTP Cookie File\n#HttpOnly_127.0.0.1\tFALSE\t/\tTRUE\t0\t%s\t%s\n" % (c.name, c.value))
print('đã lưu phiên admin (không in giá trị)')
