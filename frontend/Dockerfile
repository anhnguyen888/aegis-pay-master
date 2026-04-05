# ─── Aegis Pay Frontend ─────────────────────────────────────
# Multi-stage: Build Expo Web → Serve with Nginx

# === Stage 1: Build ===
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy application code
COPY . .

# Build Expo for web (static export)
RUN npx expo export --platform web

# === Stage 2: Serve ===
FROM nginx:alpine

# Remove default nginx page
RUN rm -rf /usr/share/nginx/html/*

# Copy built web app
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
