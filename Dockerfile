FROM node:24-bookworm-slim
WORKDIR /srv/library
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY app ./app
COPY db/migrations ./db/migrations
COPY db/init ./db/init
USER node
EXPOSE 3000
CMD ["node", "app/server.js"]
