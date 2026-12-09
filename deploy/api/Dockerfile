# GGO backend thật: Express phục vụ cả file tĩnh lẫn API, nói chuyện với MySQL (container ggo-db). Build từ gốc repo:
#   docker build -f deploy/api/Dockerfile -t ggo-api:<commit> .   (scripts/vps.sh build làm việc này trên VPS, tag theo commit như ggo-static)
# Không có bí mật nào trong image: mật khẩu và khóa đọc từ file lúc chạy (deploy/api/entrypoint.sh).
# Image không có tests, e2e, scripts nạp/xóa dữ liệu (db-init, db-seed, test): không có đường nào để một lần deploy xóa dữ liệu thật.
FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY db ./db
COPY mock ./mock
COPY js ./js
COPY css ./css
COPY fonts ./fonts
COPY images ./images
COPY *.html robots.txt sitemap.xml favicon.ico ./
COPY scripts/vps-init.js scripts/sample-refresh.js scripts/db-migrate.js ./scripts/
COPY deploy/api/entrypoint.sh /usr/local/bin/ggo-entrypoint
RUN chmod 755 /usr/local/bin/ggo-entrypoint
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/meta').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["ggo-entrypoint"]
CMD ["node", "src/server.js"]
