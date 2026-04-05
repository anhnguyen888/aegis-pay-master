# ─── Aegis Pay Backend ──────────────────────────────────────
# Node.js 20 Alpine for minimal image size

FROM node:20-alpine

# bcrypt requires native compilation tools
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Install dependencies first (better layer caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && apk del python3 make g++

# Copy application code
COPY . .

# Expose API port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

CMD ["node", "index.js"]
