FROM node:24-alpine
WORKDIR /app
COPY package.json update-zones.mjs ./
COPY server ./server
COPY public ./public

USER node
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

CMD ["node", "server/server.js"]
