FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json vite.config.js index.html ./
COPY src ./src
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 UPLOAD_DIR=/app/uploads
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /app/uploads && chown node:node /app/uploads
COPY --chown=node:node server.js ./
COPY --chown=node:node lib ./lib
COPY --chown=node:node bot ./bot
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node migrations ./migrations
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node src/assets/Allo-OFL.txt ./font-licenses/Allo-OFL.txt
COPY --chown=node:node src/assets/GolosText-OFL.txt ./font-licenses/GolosText-OFL.txt
COPY --chown=node:node src/assets/RobotoCondensed-OFL.txt ./font-licenses/RobotoCondensed-OFL.txt
USER node
EXPOSE 3000
CMD ["node","server.js"]
