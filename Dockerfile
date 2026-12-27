FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
ARG PAPERCRANE_NPM_REGISTRY=https://registry.npmjs.org
RUN npm ci --registry="$PAPERCRANE_NPM_REGISTRY" --replace-registry-host=always --no-fund --no-audit
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4396 DATA_DIR=/app/data
COPY --from=build /build/dist ./dist
COPY --from=build /build/package.json /build/LICENSE /build/NOTICE ./
COPY --from=build /build/server ./server
COPY --from=build /build/node_modules/jpeg-js ./node_modules/jpeg-js
COPY --from=build /build/node_modules/pngjs ./node_modules/pngjs
COPY --from=build /build/src/inspiration/sources.ts /build/src/inspiration/stock.ts /build/src/inspiration/subjects.ts /build/src/inspiration/verifiedScenes.ts /build/src/inspiration/editorialCatalog.ts /build/src/inspiration/sceneCatalog.ts /build/src/inspiration/trends.ts /build/src/inspiration/china.ts /build/src/inspiration/graphic.ts /build/src/inspiration/glyphs.ts ./src/inspiration/
COPY --from=build /build/src/lib/assets.ts /build/src/lib/photos.ts /build/src/lib/render.ts /build/src/lib/review.ts /build/src/lib/styles.ts ./src/lib/
COPY --from=build /build/src/content/themes.ts /build/src/content/article.ts ./src/content/
COPY --from=build /build/scripts/backup.mjs ./scripts/
RUN mkdir -p data && chown node:node data && chmod 700 data
USER node
EXPOSE 4396
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:4396/api/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/start.mjs"]
