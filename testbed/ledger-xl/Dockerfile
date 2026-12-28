FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY test ./test

ENV NODE_ENV=production
ENV DATABASE_PATH=/app/data/ledger.db
EXPOSE 3000

CMD ["npm", "test"]
