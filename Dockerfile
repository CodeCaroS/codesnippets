FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY tsconfig.base.json ./
COPY shared/package*.json shared/
COPY server/package*.json server/
COPY client/package*.json client/
RUN npm ci
COPY shared shared
COPY server server
COPY client client
RUN npm run build

FROM node:22-bookworm-slim AS server
WORKDIR /app
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared/dist shared/dist
COPY --from=build /app/server/dist server/dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001
EXPOSE 3001
CMD ["node", "server/dist/index.js"]

FROM nginx:alpine AS client
COPY --from=build /app/client/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
