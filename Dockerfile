FROM node:22-alpine AS frontend-builder
WORKDIR /app/travelable
COPY travelable/package*.json ./
RUN npm ci
COPY travelable/ ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app/server
ENV NODE_ENV=production
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/ ./
COPY --from=frontend-builder /app/travelable/dist /app/travelable/dist

EXPOSE 5000
CMD ["node", "index.js"]
