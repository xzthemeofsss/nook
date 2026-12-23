set shell := ["bash", "-euo", "pipefail", "-c"]

pve_host := env("NOOK_PVE_HOST", "pve")
ct_id := env("NOOK_CT_ID", "136")
remote_dir := "/opt/kaneo"
base_image := "ghcr.io/usekaneo/kaneo:latest"
local_image := "nook:local"
site_url := env("NOOK_SITE_URL", "https://nook.neight.site")

default:
    @just --list

# Build the web production bundle locally
build-web:
    corepack pnpm --filter @kaneo/web build
    find apps/web/dist -type f -name '*.map' -delete

# Build workspace packages and API locally
build-api:
    corepack pnpm build:dependencies
    corepack pnpm --filter @kaneo/api build

# Deploy web changes directly to PVE CT 136 (no GitHub Actions)
deploy: build-web
    #!/usr/bin/env bash
    set -euo pipefail
    expected_entry=$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)
    echo "==> Syncing apps/web/dist ($expected_entry) to {{pve_host}} CT {{ct_id}}..."
    tar -czf - -C apps/web/dist . | ssh "{{pve_host}}" "pct exec {{ct_id}} -- sh -eu -c '
      rm -rf {{remote_dir}}/build
      mkdir -p {{remote_dir}}/build/web-dist
      tar -xzf - -C {{remote_dir}}/build/web-dist
      cat > {{remote_dir}}/build/Dockerfile <<\"EOF\"
    FROM {{base_image}}
    USER root
    RUN rm -rf /usr/share/nginx/html/*
    COPY --chown=appuser:appuser web-dist /usr/share/nginx/html
    USER 1001:0
    EOF
      docker build -t {{local_image}} {{remote_dir}}/build
      rm -rf {{remote_dir}}/build
      cd {{remote_dir}}
      [ -f compose.yml.orig ] || cp compose.yml compose.yml.orig
      sed -i \"s|image: {{base_image}}|image: {{local_image}}|\" compose.yml
      docker compose up -d --no-deps --force-recreate kaneo
      echo \"==> Waiting for kaneo health check...\"
      for i in \$(seq 1 45); do
        if wget -Y off -qO- http://127.0.0.1:5173/api/health >/dev/null 2>&1; then
          echo \"==> API is healthy\"
          break
        fi
        if [ \"\$i\" -eq 45 ]; then
          echo \"ERROR: kaneo failed to become healthy\" >&2
          docker compose logs --tail=50 kaneo >&2
          exit 1
        fi
        sleep 2
      done
      live_entry=\$(wget -Y off -qO- http://127.0.0.1:5173/ | grep -oE \"/assets/index-[^\\\"]+\\.js\" | head -n 1)
      echo \"==> Live bundle: \$live_entry\"
      if [ \"\$live_entry\" != \"$expected_entry\" ]; then
        echo \"ERROR: expected $expected_entry but live server returned \$live_entry\" >&2
        exit 1
      fi
    '"
    echo "==> Deployed successfully to {{site_url}} ($expected_entry)"

# Deploy both API and web changes directly to PVE CT 136
deploy-full: build-api build-web
    #!/usr/bin/env bash
    set -euo pipefail
    expected_entry=$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)
    stage=$(mktemp -d)
    trap 'rm -rf "$stage"' EXIT
    mkdir -p "$stage/web-dist" "$stage/app/apps/api" "$stage/app/packages" "$stage/app/plugins/gantt"
    cp -R apps/web/dist/. "$stage/web-dist/"
    cp -R apps/api/dist "$stage/app/apps/api/dist"
    cp -R apps/api/drizzle "$stage/app/apps/api/drizzle"
    for pkg in email permissions importers mcp plugin-sdk plugin-loader cli; do
      mkdir -p "$stage/app/packages/$pkg"
      cp -R "packages/$pkg/dist" "$stage/app/packages/$pkg/dist"
    done
    cp -R plugins/gantt/dist "$stage/app/plugins/gantt/dist"
    echo "==> Syncing API + Web ($expected_entry) to {{pve_host}} CT {{ct_id}}..."
    tar -czf - -C "$stage" . | ssh "{{pve_host}}" "pct exec {{ct_id}} -- sh -eu -c '
      rm -rf {{remote_dir}}/build
      mkdir -p {{remote_dir}}/build
      tar -xzf - -C {{remote_dir}}/build
      cat > {{remote_dir}}/build/Dockerfile <<\"EOF\"
    FROM {{base_image}}
    USER root
    RUN rm -rf /usr/share/nginx/html/* /app/apps/api/dist /app/apps/api/drizzle
    COPY --chown=appuser:appuser web-dist /usr/share/nginx/html
    COPY --chown=appuser:appuser app/apps/api/dist /app/apps/api/dist
    COPY --chown=appuser:appuser app/apps/api/drizzle /app/apps/api/drizzle
    COPY --chown=appuser:appuser app/packages/email/dist /app/packages/email/dist
    COPY --chown=appuser:appuser app/packages/permissions/dist /app/packages/permissions/dist
    COPY --chown=appuser:appuser app/packages/importers/dist /app/packages/importers/dist
    COPY --chown=appuser:appuser app/packages/mcp/dist /app/packages/mcp/dist
    COPY --chown=appuser:appuser app/packages/plugin-sdk/dist /app/packages/plugin-sdk/dist
    COPY --chown=appuser:appuser app/packages/plugin-loader/dist /app/packages/plugin-loader/dist
    COPY --chown=appuser:appuser app/packages/cli/dist /app/packages/cli/dist
    COPY --chown=appuser:appuser app/plugins/gantt/dist /app/plugins/gantt/dist
    USER 1001:0
    EOF
      docker build -t {{local_image}} {{remote_dir}}/build
      rm -rf {{remote_dir}}/build
      cd {{remote_dir}}
      [ -f compose.yml.orig ] || cp compose.yml compose.yml.orig
      sed -i \"s|image: {{base_image}}|image: {{local_image}}|\" compose.yml
      docker compose up -d --no-deps --force-recreate kaneo
      echo \"==> Waiting for kaneo health check...\"
      for i in \$(seq 1 45); do
        if wget -Y off -qO- http://127.0.0.1:5173/api/health >/dev/null 2>&1; then
          echo \"==> API is healthy\"
          break
        fi
        if [ \"\$i\" -eq 45 ]; then
          echo \"ERROR: kaneo failed to become healthy\" >&2
          docker compose logs --tail=50 kaneo >&2
          exit 1
        fi
        sleep 2
      done
      live_entry=\$(wget -Y off -qO- http://127.0.0.1:5173/ | grep -oE \"/assets/index-[^\\\"]+\\.js\" | head -n 1)
      echo \"==> Live bundle: \$live_entry\"
      if [ \"\$live_entry\" != \"$expected_entry\" ]; then
        echo \"ERROR: expected $expected_entry but live server returned \$live_entry\" >&2
        exit 1
      fi
    '"
    echo "==> Deployed full stack successfully to {{site_url}} ($expected_entry)"

# Roll back CT 136 to the upstream base image
rollback:
    #!/usr/bin/env bash
    set -euo pipefail
    ssh "{{pve_host}}" "pct exec {{ct_id}} -- sh -eu -c '
      cd {{remote_dir}}
      if [ -f compose.yml.orig ]; then
        cp compose.yml.orig compose.yml
      else
        sed -i \"s|image: {{local_image}}|image: {{base_image}}|\" compose.yml
      fi
      docker compose up -d --no-deps --force-recreate kaneo
      for i in \$(seq 1 45); do
        if wget -Y off -qO- http://127.0.0.1:5173/api/health >/dev/null 2>&1; then
          echo \"==> Rolled back to {{base_image}} and healthy\"
          exit 0
        fi
        sleep 2
      done
      exit 1
    '"

# Check production container status and health
status:
    #!/usr/bin/env bash
    set -euo pipefail
    ssh "{{pve_host}}" "pct exec {{ct_id}} -- sh -eu -c '
      cd {{remote_dir}}
      docker compose ps
      echo ---
      wget -Y off -qO- http://127.0.0.1:5173/api/health && echo
    '"

# Tail production kaneo logs
logs:
    ssh "{{pve_host}}" "pct exec {{ct_id}} -- sh -eu -c 'cd {{remote_dir}} && docker compose logs -f --tail=100 kaneo'"

# Build the macOS desktop shell (only needed when desktop/ changes)
desktop-build:
    cd desktop && bun run build
