# syntax=docker/dockerfile:1
# Ảnh chạy backend Scam Shield trên Cloud Run (research R5).

# ---------- Tầng build ----------
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# ---------- Tầng runtime ----------
FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# Chạy bằng user không phải root (user `node` có sẵn trong ảnh chính thức).
USER node
# Cloud Run truyền cổng qua biến PORT.
ENV PORT=8080
EXPOSE 8080
CMD ["node", "dist/main.js"]
