const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const config = require('./config');
const { pool } = require('./db');
const { loadUser } = require('./middleware/auth');
const { csrfProtection } = require('./middleware/csrf');
const { errorHandler, apiNotFound } = require('./middleware/error');
const { sweepDue } = require('./middleware/sweep');
const { strictInput } = require('./middleware/strictInput');
const { mountStatic, SECURITY_HEADERS } = require('./static-site');

/**
 * @param {{ production?: boolean }} [opts] production mặc định theo NODE_ENV; chỉ test truyền vào để dựng cả hai chế độ.
 * Ở production KHÔNG gắn router dev (không phải gắn rồi chặn): /api/dev/* khi đó là 404 như mọi đường dẫn lạ.
 * Webhook SePay chỉ được gắn khi có SEPAY_API_KEY lúc dựng app; không có khóa thì /api/webhooks/* là 404 như đường dẫn lạ.
 */
function createApp({ production = config.isProduction, devRoutes = process.env.ENABLE_DEV_ROUTES === 'true', sepayWebhook = Boolean(config.sepayApiKey) } = {}) {
  const app = express();
  if (production) {
    // Sau đúng một proxy (Traefik): req.ip là địa chỉ proxy thấy, cookie phiên Secure cần X-Forwarded-Proto=https của proxy.
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
  }

  app.use(helmet({ contentSecurityPolicy: false, hsts: false, frameguard: false }));
  app.use((req, res, next) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    next();
  });
  app.use(express.json({ limit: '50kb' }));
  // Construct the API router before creating MySQLStore: a synchronous route-module load error must not leak
  // the store's expiry timer and keep startup/test processes alive.
  const api = express.Router();
  if (sepayWebhook) api.use('/webhooks', require('./routes/webhooks')); // máy chủ gọi máy chủ: không phiên, không CSRF, tự xác thực bằng khóa API
  api.use(strictInput);
  api.use(loadUser);
  api.use(csrfProtection);
  api.use(sweepDue);
  api.use('/meta', require('./routes/meta'));
  api.use('/auth', require('./routes/auth').router);
  api.use('/venues', require('./routes/venues'));
  api.use('/bookings', require('./routes/bookings'));
  api.use('/waitlist', require('./routes/waitlist'));
  api.use('/notifications', require('./routes/notifications'));
  api.use('/owner/bookings', require('./routes/owner-bookings'));
  api.use('/admin/bookings', require('./routes/admin-bookings'));
  api.use('/owner', require('./routes/owner-venues'));
  api.use('/owner', require('./routes/owner-blocks'));
  api.use('/admin', require('./routes/admin'));
  api.use('/matches', require('./routes/matches'));
  api.use('/owner/matches', require('./routes/owner-matches'));
  api.use(require('./routes/transfers'));
  api.use('/requests', require('./routes/requests'));
  api.use('/owner', require('./routes/owner-requests'));
  api.use('/leagues', require('./routes/leagues'));
  api.use('/owner/leagues', require('./routes/owner-leagues'));
  api.use('/owner', require('./routes/owner-bank'));
  if (!production && devRoutes) api.use('/dev', require('./routes/dev'));
  api.use(apiNotFound);

  const store = new MySQLStore({ createDatabaseTable: false }, pool);
  app.use(
    session({
      name: 'fb.sid',
      secret: config.sessionSecret,
      store,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: production,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );
  app.use('/api', api);

  // FE do Express phục vụ thì chạy chế độ thật; bản tĩnh (Cloudflare, prototype 4100) dùng js/mode.js gốc = mock.
  const devTools = !production && devRoutes;
  app.get('/js/mode.js', (req, res) => {
    res.type('application/javascript').set('Cache-Control', 'no-store');
    res.send(`export const SERVED_BY_API = true;\nexport const DEV_TOOLS = ${devTools};\n`);
  });
  // /styleguide là trang làm việc của người dựng giao diện (không có trong điều hướng); bản chạy thật không phục vụ, bản mock và prototype giữ như cũ.
  mountStatic(app, undefined, { hidePages: production ? ['styleguide'] : [] });
  app.use(errorHandler);

  // Đóng store (hẹn giờ dọn session) khi tắt server hoặc kết thúc test. Chờ store khởi tạo xong, nếu không hẹn giờ
  // được đặt sau lúc đóng và giữ tiến trình sống mãi.
  app.shutdown = async () => {
    await store.onReady();
    await store.close();
  };
  return app;
}

module.exports = { createApp };
