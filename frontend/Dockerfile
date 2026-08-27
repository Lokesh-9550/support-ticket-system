# syntax=docker/dockerfile:1

# --- Stage 1: build the Vite app ---
FROM node:22-alpine AS build
WORKDIR /app

# Install dependencies first for better layer caching.
COPY package.json package-lock.json* ./
RUN npm ci || npm install

# Build the production bundle (Vite outputs to /app/dist).
COPY . .
RUN npm run build

# --- Stage 2: serve the static bundle with nginx ---
FROM nginx:alpine

# SPA + reverse-proxy configuration.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static build output.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
