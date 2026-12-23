set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

# Release from clean main: auto-detect web vs full stack, check, deploy, verify, tag
release *args:
    bash deploy/nook-deploy.sh release {{args}}

# Force web-only release from clean main
release-web *args:
    bash deploy/nook-deploy.sh release --web {{args}}

# Force full-stack (API + packages + web) release from clean main
release-full *args:
    bash deploy/nook-deploy.sh release --full {{args}}

# Deploy current working tree's web bundle from any branch (no git tag / no history entry)
deploy-preview:
    bash deploy/nook-deploy.sh preview

# Roll back to the previous release (or pass a specific tag, e.g. 20261223-1055-d1d6303)
rollback tag="":
    bash deploy/nook-deploy.sh rollback {{tag}}

# Roll back to the upstream ghcr.io/usekaneo/kaneo:latest image
rollback-upstream:
    bash deploy/nook-deploy.sh rollback-upstream

# Dump a PostgreSQL snapshot into /opt/kaneo/backups/ on CT 136
backup-db:
    bash deploy/nook-deploy.sh backup-db

# Show release history and local Docker images on CT 136
releases:
    bash deploy/nook-deploy.sh releases

# Show container status, active image, served bundle, and API health
status:
    bash deploy/nook-deploy.sh status

# Tail production kaneo logs
logs:
    bash deploy/nook-deploy.sh logs

# Build the web production bundle locally
build-web:
    corepack pnpm --filter @kaneo/web build
    find apps/web/dist -type f -name '*.map' -delete

# Build workspace packages and API locally
build-api:
    corepack pnpm build:dependencies
    corepack pnpm --filter @kaneo/api build
