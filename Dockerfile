FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
# Backend's public URL, shown in the panel (device-agent server, camera webhooks)
ARG VITE_PUBLIC_API_URL=
ENV VITE_PUBLIC_API_URL=$VITE_PUBLIC_API_URL
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY default.conf.template /etc/nginx/templates/default.conf.template

ENV BACKEND_URL=http://host.docker.internal:8085

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
