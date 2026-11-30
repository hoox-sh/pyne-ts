# syntax=docker/dockerfile:1
#
# @hoox-sh/pyne-ts — CLI + library image (Bun runtime).
#
# Build (BuildKit required, default in current Docker):
#   docker build --build-arg VERSION=$(bun -e 'console.log(require("./package.json").version)') -t pyne-ts .
#
# `VERSION` / `VCS_REF` only feed OCI labels. The CLI always reports the real
# version from /app/package.json at runtime, so a plain `docker build .` is
# safe — the version label just reads `dev`.
#
# Stages:
#   deps    production node_modules only, via BuildKit cache mount
#   dev     full toolchain (devDependencies + tests): docker build --target dev .
#   runtime minimal final image (default): prod deps + src + CLI, non-root
#
# Base image is pinned by tag AND digest (multi-arch index). To bump:
# change BUN_VERSION, then refresh BUN_DIGEST with
#   docker buildx imagetools inspect oven/bun:<new-tag> --format '{{.Manifest.Digest}}'

ARG BUN_VERSION=1.4.4
ARG BUN_DIGEST=sha256:1846adf22496bd711036aae8be147e57bdebbaea2e5264e3e0b5af1db187d9a4

ARG VERSION=dev
ARG VCS_REF=unspecified

# ---------------------------------------------------------------------------
FROM oven/bun:${BUN_VERSION}-slim@${BUN_DIGEST} AS base
WORKDIR /app

# ---- production dependencies, cached across builds --------------------------
FROM base AS deps
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production

# ---- dev target: full toolchain, runs the test suite by default ------------
FROM base AS dev
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile
COPY . .
CMD ["bun", "test"]

# ---- runtime: minimal final image -------------------------------------------
FROM base AS runtime

ARG VERSION
ARG VCS_REF
ARG BUN_VERSION
LABEL org.opencontainers.image.title="pyne-ts" \
      org.opencontainers.image.description="PyneTS — TypeScript/Bun Pine Script library for PYNE: parse, unparse, interpret, compile, streaming" \
      org.opencontainers.image.url="https://github.com/hoox-sh/pyne-ts" \
      org.opencontainers.image.source="https://github.com/hoox-sh/pyne-ts" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later" \
      org.opencontainers.image.vendor="hoox-sh" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${VCS_REF}" \
      org.opencontainers.image.base.name="docker.io/oven/bun:${BUN_VERSION}-slim"

ENV NODE_ENV=production

# oven/bun:slim ships only root — create an unprivileged user.
RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin pyne

COPY --from=deps /app/node_modules ./node_modules
COPY package.json LICENSE NOTICE ./
COPY src ./src

# Drop privileges. /app stays root-owned (read+exec only). Numeric UID for
# k8s runAsNonRoot-style checks; matches the `pyne` user created above (10001).
USER 10001

# CLI by default; library code: docker run --rm --entrypoint bun <img> -e '...'
ENTRYPOINT ["bun", "/app/src/cli.ts"]
CMD ["--help"]
