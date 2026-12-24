FROM node:20.20.2-alpine AS build
WORKDIR /repo

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_APP_ENV=production
ARG VITE_API_BASE_URL=http://localhost:3000
ARG VITE_GATEWAY_URL=http://localhost:8080
ARG VITE_AI_SERVICE_URL=http://localhost:8000
ENV VITE_APP_ENV=$VITE_APP_ENV \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_GATEWAY_URL=$VITE_GATEWAY_URL \
    VITE_AI_SERVICE_URL=$VITE_AI_SERVICE_URL

RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/dist /usr/share/nginx/html

EXPOSE 8080
