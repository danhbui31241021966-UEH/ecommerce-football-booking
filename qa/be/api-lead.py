# Trình gọi API nhỏ cho lead: giữ cookie (kể cả cookie Secure qua proxy http cục bộ) và tự lấy CSRF. Không in bí mật.
import json, urllib.request, urllib.error, http.cookiejar, os
B = 'http://127.0.0.1:3041'
class Client:
    def __init__(self, jar):
        self.cj = http.cookiejar.MozillaCookieJar(jar)
        if os.path.exists(jar):
            try: self.cj.load(ignore_discard=True, ignore_expires=True)
            except Exception: pass
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cj))
        self.jar = jar
    def _fix(self):
        for c in self.cj: c.secure = False
    def raw(self, path, data=None, method=None, tok=None):
        h = {'Content-Type': 'application/json'}
        if tok: h['X-CSRF-Token'] = tok
        self._fix()
        req = urllib.request.Request(B + path, data=json.dumps(data).encode() if data is not None else None, headers=h, method=method)
        try:
            with self.op.open(req, timeout=25) as r: out = (r.status, json.loads(r.read() or b'{}'))
        except urllib.error.HTTPError as e:
            body = e.read()
            try: out = (e.code, json.loads(body or b'{}'))
            except Exception: out = (e.code, {'raw': body[:200].decode('utf8', 'replace')})
        self._fix(); self.cj.save(ignore_discard=True, ignore_expires=True); os.chmod(self.jar, 0o600)
        return out
    def get(self, path): return self.raw(path)
    def write(self, path, data=None, method='POST'):
        tok = self.raw('/api/auth/csrf')[1].get('csrfToken')
        return self.raw(path, data if data is not None else {}, method, tok)
