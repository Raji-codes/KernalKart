# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json tsconfig.json vite.config.ts index.html ./
RUN npm install --no-audit --no-fund --legacy-peer-deps
COPY src ./src
RUN npm run build

# Stage 2: Non-root unprivileged Nginx static server
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["nginx", "-g", "daemon off;"]
