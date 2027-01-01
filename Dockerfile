FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /storage && chown node:node /storage
COPY public ./public
COPY licenses ./licenses
COPY data/questions.json ./data/questions.json
COPY bank.js server.js ./
ENV HOST=0.0.0.0 PORT=3288 NODE_ENV=production ARENA_DB=/storage/arena.sqlite
USER node
EXPOSE 3288
VOLUME ["/storage"]
CMD ["node", "server.js"]
