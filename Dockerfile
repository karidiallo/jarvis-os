FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force
COPY --chown=node:node index.html ./
COPY --chown=node:node server ./server
USER node
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node","server/server.mjs"]
