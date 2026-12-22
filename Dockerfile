FROM node:24-alpine AS dependencias
WORKDIR /app
RUN npm install --global pnpm@11.20.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/content/package.json packages/content/
COPY packages/motores/package.json packages/motores/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile
COPY . .

FROM dependencias AS construcao-web
RUN pnpm build

FROM nginx:stable-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construcao-web /app/apps/web/dist /usr/share/nginx/html

FROM dependencias AS api
WORKDIR /app/apps/api
USER node
CMD ["node", "src/index.ts"]
