FROM node:26-trixie-slim AS manifests
WORKDIR /app
COPY .npmrc package*.json tsconfig.base.json ./
COPY shared/package*.json shared/
COPY server/package*.json server/
COPY client/package*.json client/
COPY e2e/package*.json e2e/

FROM manifests AS build
RUN npm ci
COPY shared shared
COPY server server
COPY client client
RUN npm run build

FROM manifests AS server-dependencies
RUN npm ci --omit=dev --workspace=server

FROM node:26-trixie-slim AS server
WORKDIR /app
COPY --from=server-dependencies /app/package.json ./
COPY --from=server-dependencies /app/node_modules ./node_modules
COPY --from=build /app/server/package.json server/
COPY --from=build /app/server/dist server/dist
COPY docker/entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001 DATABASE_PATH=/data/codesnippets.sqlite ALLOWED_HOSTS=codesnippets-server
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server/dist/index.js"]

FROM nginx:1.31-alpine AS client
COPY --from=build /app/client/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
