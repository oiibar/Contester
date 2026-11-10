# syntax=docker/dockerfile:1

# ---- Build ------------------------------------------------------------------
FROM node:26-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Public origin used for robots.txt and sitemap.xml.
ARG SITE_URL=http://localhost:3200
ENV SITE_URL=${SITE_URL}
RUN npm run build

# ---- Runtime ----------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.29-alpine

# Where /api/ is proxied to; substituted into the template at start-up.
ENV API_UPSTREAM=api:8080
# Only substitute our own variable, never nginx's $uri, $host, ...
ENV NGINX_ENVSUBST_FILTER=^API_UPSTREAM$

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
