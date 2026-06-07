# syntax=docker/dockerfile:1

# ---------- build stage ----------
# Debian/glibc base so the @mastra/libsql native binding builds/loads cleanly (alpine/musl needs gcompat).
FROM node:22-bookworm AS build
WORKDIR /app

# Install against the lockfile first for a cache-friendly layer.
COPY package.json package-lock.json ./
RUN npm ci

# Build the standalone Node server with the Studio UI bundled into .mastra/output/studio.
COPY . .
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN npx mastra build --studio

# ---------- runtime stage ----------
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4111 \
    MASTRA_STUDIO_PATH=/app/.mastra/output/studio

# curl is used by Coolify's container health check (slim images don't ship curl/wget).
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

# The build output is self-contained (bundled node_modules + package.json) — just copy it.
COPY --from=build /app/.mastra/output ./.mastra/output

# Container-level health check (also satisfies Coolify) — hits /health via curl.
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD curl -fsS http://127.0.0.1:4111/health || exit 1

# Persistent LibSQL DB lives here; Coolify mounts a volume at /app/data.
RUN mkdir -p /app/data \
 && groupadd -g 1001 nodejs \
 && useradd -u 1001 -g nodejs -m mastra \
 && chown -R mastra:nodejs /app
USER mastra

EXPOSE 4111
CMD ["node", ".mastra/output/index.mjs"]
