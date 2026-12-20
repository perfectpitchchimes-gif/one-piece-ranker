FROM node:24-slim

WORKDIR /app

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy server, public assets, and researched catalog/fighter data
COPY portable-local.mjs ./
COPY server ./server
COPY public ./public
COPY worker/data ./worker/data
COPY scripts/compress-db.mjs ./scripts/compress-db.mjs

RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=4173
ENV HOST=0.0.0.0
ENV PUBLIC_MODE=1
ENV DATA_DIR=/data

EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4173) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "portable-local.mjs", "--public"]
