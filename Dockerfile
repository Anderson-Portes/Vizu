FROM node:24-bookworm-slim AS frontend-builder

WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vite.config.ts ./
COPY public ./public
COPY resources ./resources

RUN npm run build

FROM golang:1.27-bookworm AS go-builder

WORKDIR /build

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/app .

FROM debian:bookworm-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/sh vizu

WORKDIR /app

COPY --from=go-builder --chown=vizu:vizu /out/app ./app
COPY --from=frontend-builder --chown=vizu:vizu /build/public ./public
COPY --chown=vizu:vizu storage ./storage

RUN chown -R vizu:vizu /app

USER vizu

CMD ["sh", "-c", "./app migrate --force && exec ./app"]

