set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

# Release from clean main: auto-detect web vs full stack, check, deploy, verify, tag
release *args:
    bash deploy/nook-deploy.sh release {{args}}

# Force web-only release from clean main (zero-downtime Caddy symlink flip)
release-web *args:
    bash deploy/nook-deploy.sh release --web {{args}}

# Force full-stack (API + packages + web) release from clean main
release-full *args:
    bash deploy/nook-deploy.sh release --full {{args}}

# Deploy current working tree's web bundle from any branch (no git tag / no history entry)
deploy-preview:
    bash deploy/nook-deploy.sh preview

# Roll back to the previous release (or pass a specific tag, e.g. 20261223-1136-9dc233f)
rollback tag="":
    bash deploy/nook-deploy.sh rollback {{tag}}

# Dump a PostgreSQL 16 snapshot from CT 111 into /opt/nook/backups/ on CT 136
backup-db:
    bash deploy/nook-deploy.sh backup-db

# Show release history and retained web/api releases on CT 136
releases:
    bash deploy/nook-deploy.sh releases

# Show CT 136 services, active releases, CT 111 PostgreSQL, and public health/bundle
status:
    bash deploy/nook-deploy.sh status

# Tail production nook-api systemd logs on CT 136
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

# Run mobile typecheck, unit tests, and lint
mobile-check:
    corepack pnpm --filter @kaneo/editor build
    corepack pnpm --filter @kaneo/mobile typecheck
    corepack pnpm --filter @kaneo/mobile test
    corepack pnpm --filter @kaneo/mobile lint

# Check local macOS iOS build toolchain, signing, simulators, and devices
mobile-ios-doctor:
    bash scripts/mobile/ios-build.sh doctor

# Generate apps/mobile/ios via Expo prebuild (pass --clean or --no-install)
mobile-ios-prebuild *args:
    bash scripts/mobile/ios-build.sh prebuild {{args}}

# Build and install Nook on a connected iPhone/iPad (pass --device NAME or --release)
mobile-ios *args:
    bash scripts/mobile/ios-build.sh device {{args}}

# Build and launch Nook on an iOS Simulator (pass --device NAME or --release)
mobile-ios-sim *args:
    bash scripts/mobile/ios-build.sh simulator {{args}}
