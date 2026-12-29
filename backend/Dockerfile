FROM oven/bun:1 AS bun

FROM node:26-slim
# yt-dlp is a Python program.
RUN apt-get update && apt-get install -y --no-install-recommends python3 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ENV NODE_ENV=production
USER node
EXPOSE 6767
CMD ["./node_modules/.bin/tsx", "src/server.ts"]
