FROM node:24-bookworm-slim

WORKDIR /app/uygulama

COPY uygulama/package*.json ./
RUN npm ci

COPY uygulama/ ./
RUN npm run build

ENV NODE_ENV=production \
    KUYUMCU_BULUT_SUNUCU=1 \
    KUYUMCU_SADECE_API=1 \
    PORT=8787

EXPOSE 8787

CMD ["npm", "start"]
