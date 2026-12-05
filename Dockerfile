FROM node:26-alpine

RUN apk add --no-cache ffmpeg tzdata

WORKDIR /app

COPY docker/package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY docker/server.js ./
COPY docker/public ./public

ENV NODE_ENV=production
ENV PORT=3740
ENV DATA_DIR=/data

VOLUME ["/data"]
EXPOSE 3740

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3740/api/health || exit 1

CMD ["node", "server.js"]
