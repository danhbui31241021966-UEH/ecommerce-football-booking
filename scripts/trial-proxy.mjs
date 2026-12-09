// Proxy cục bộ cho bản thử qua SSH tunnel: ggo-api chạy production nên chỉ đặt cookie phiên Secure khi proxy phía trước báo https.
// Tunnel không phải proxy nên không có X-Forwarded-Proto; proxy này thêm header đó (như Traefik sẽ làm) để đăng nhập chạy được qua http://127.0.0.1.
//   node scripts/trial-proxy.mjs [cổng_nghe=3041] [cổng_tunnel=3040]
import http from 'node:http';

const [listen = '3041', target = '3040'] = process.argv.slice(2);
http.createServer((req, res) => {
  const up = http.request({ host: '127.0.0.1', port: Number(target), method: req.method, path: req.url, headers: { ...req.headers, 'x-forwarded-proto': 'https', 'x-forwarded-for': req.socket.remoteAddress } }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', (e) => { res.writeHead(502); res.end(`tunnel lỗi: ${e.code}`); });
  req.pipe(up);
}).listen(Number(listen), '127.0.0.1', () => console.log(`http://127.0.0.1:${listen} → 127.0.0.1:${target} (thêm X-Forwarded-Proto: https)`));
