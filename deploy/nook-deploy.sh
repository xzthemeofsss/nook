#!/usr/bin/env bash
set -euo pipefail

PVE_HOST="${NOOK_PVE_HOST:-pve}"
CT_ID="${NOOK_CT_ID:-136}"
REMOTE_DIR="/opt/kaneo"
BASE_IMAGE="${NOOK_BASE_IMAGE:-ghcr.io/usekaneo/kaneo:latest}"
IMAGE_REPO="nook"
SITE_URL="${NOOK_SITE_URL:-https://nook.neight.site}"
KEEP_IMAGES="${NOOK_KEEP_IMAGES:-5}"
KEEP_BACKUPS="${NOOK_KEEP_BACKUPS:-10}"
LOCK_DIR="${TMPDIR:-/tmp}/nook-deploy.lock"
LOCK_OWNED=0

SERVER_PATHS=(apps packages plugins i18n justfile deploy pnpm-lock.yaml Dockerfile.kaneo)

die() {
  echo "ERROR: $*" >&2
  exit 1
}

release_lock() {
  if [[ "$LOCK_OWNED" -eq 1 ]]; then
    rmdir "$LOCK_DIR" 2>/dev/null || true
    LOCK_OWNED=0
  fi
}

acquire_lock() {
  local waited=0
  while ! mkdir "$LOCK_DIR" 2>/dev/null; do
    if [[ "$waited" -eq 0 ]]; then
      echo "==> Another deploy is in progress, waiting for lock ($LOCK_DIR)..."
    fi
    sleep 2
    waited=$((waited + 2))
    if [[ "$waited" -ge 300 ]]; then
      die "Timed out waiting for deploy lock ($LOCK_DIR). Remove it manually if stale."
    fi
  done
  LOCK_OWNED=1
  trap release_lock EXIT INT TERM
}

remote() {
  ssh "$PVE_HOST" "pct exec $CT_ID -- sh -eu -c $(printf '%q' "$1")"
}

ensure_deps() {
  if [[ ! -d node_modules ]]; then
    echo "==> Installing dependencies..."
    corepack pnpm install --frozen-lockfile --prefer-offline
  fi
}

ensure_workspace_packages() {
  if [[ ! -f packages/importers/dist/index.js || ! -f packages/email/dist/index.js || ! -f packages/plugin-loader/dist/index.js ]]; then
    echo "==> Building workspace packages..."
    corepack pnpm build:dependencies
  fi
}

build_web() {
  ensure_deps
  echo "==> Building @kaneo/web..."
  corepack pnpm --filter @kaneo/web build
  find apps/web/dist -type f -name '*.map' -delete
}

build_api() {
  ensure_deps
  echo "==> Building workspace packages and @kaneo/api..."
  corepack pnpm build:dependencies
  corepack pnpm --filter @kaneo/api build
}

backup_db() {
  local stamp
  stamp="$(date +%Y%m%d-%H%M%S)"
  echo "==> Backing up PostgreSQL on $PVE_HOST CT $CT_ID..."
  remote "
    cd $REMOTE_DIR
    mkdir -p backups
    set -a
    . ./.env
    set +a
    docker compose exec -T postgres pg_dump -U \"\${POSTGRES_USER:-kaneo}\" \"\${POSTGRES_DB:-kaneo}\" | gzip > backups/kaneo-${stamp}.sql.gz
    ls -1t backups/kaneo-*.sql.gz | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f
    ls -lh backups/kaneo-${stamp}.sql.gz
  "
}

wait_healthy() {
  local expected_entry="${1:-}"
  remote "
    cd $REMOTE_DIR
    echo '==> Waiting for kaneo health check...'
    for i in \$(seq 1 45); do
      if wget -Y off -T 5 -qO- http://127.0.0.1:5173/api/health >/dev/null 2>&1; then
        echo '==> API is healthy'
        break
      fi
      if [ \"\$i\" -eq 45 ]; then
        echo 'ERROR: kaneo failed to become healthy' >&2
        docker compose logs --tail=50 kaneo >&2
        exit 1
      fi
      sleep 2
    done
    if [ -n '$expected_entry' ]; then
      live_entry=\$(wget -Y off -qO- http://127.0.0.1:5173/ | grep -oE '/assets/index-[^\"]+\.js' | head -n 1)
      echo \"==> Live bundle: \$live_entry\"
      if [ \"\$live_entry\" != '$expected_entry' ]; then
        echo \"ERROR: expected $expected_entry but live server returned \$live_entry\" >&2
        exit 1
      fi
    fi
  "
}

switch_image() {
  local target_image="$1"
  local record_history="${2:-1}"
  remote "
    cd $REMOTE_DIR
    [ -f compose.yml.orig ] || cp compose.yml compose.yml.orig
    awk -v img='$target_image' '
      /^  kaneo:/ { in_kaneo = 1 }
      /^  [a-zA-Z0-9_-]+:/ && !/^  kaneo:/ { in_kaneo = 0 }
      in_kaneo && /^    image:/ { print \"    image: \" img; next }
      { print }
    ' compose.yml > compose.yml.tmp && mv compose.yml.tmp compose.yml
    docker compose up -d --no-deps --force-recreate kaneo
    if [ '$record_history' = '1' ]; then
      touch .release-history
      last=\$(tail -n 1 .release-history || true)
      if [ \"\$last\" != '$target_image' ]; then
        printf '%s\n' '$target_image' >> .release-history
      fi
    fi
  "
}

prune_images() {
  local active_image="$1"
  remote "
    keep_list=\$(mktemp)
    printf '%s\n' '$active_image' > \"\$keep_list\"
    if [ -f $REMOTE_DIR/.release-history ]; then
      tail -n $KEEP_IMAGES $REMOTE_DIR/.release-history >> \"\$keep_list\"
    fi
    docker images --format '{{.Repository}}:{{.Tag}}' '$IMAGE_REPO' | while read -r img; do
      [ -z \"\$img\" ] && continue
      if ! grep -Fxq \"\$img\" \"\$keep_list\"; then
        docker rmi \"\$img\" >/dev/null 2>&1 || true
      fi
    done
    rm -f \"\$keep_list\"
  "
}

current_running_image() {
  remote "docker inspect kaneo-kaneo-1 --format '{{.Config.Image}}' 2>/dev/null || echo '$BASE_IMAGE'"
}

deploy_web_payload() {
  local target_image="$1"
  local record_history="${2:-1}"
  local expected_entry stage parent_image
  expected_entry="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)"
  [[ -n "$expected_entry" ]] || die "Could not find /assets/index-*.js in apps/web/dist/index.html"

  parent_image="$(current_running_image)"
  if [[ "$parent_image" != ${IMAGE_REPO}:[0-9]* ]]; then
    parent_image="$BASE_IMAGE"
  fi

  stage="$(mktemp -d)"
  mkdir -p "$stage/web-dist"
  cp -R apps/web/dist/. "$stage/web-dist/"
  cp apps/web/nginx.kaneo.conf "$stage/nginx.kaneo.conf"

  echo "==> Building $target_image on $PVE_HOST CT $CT_ID (FROM $parent_image, bundle $expected_entry)..."
  tar -czf - -C "$stage" . | ssh "$PVE_HOST" "pct exec $CT_ID -- sh -eu -c '
    rm -rf $REMOTE_DIR/build
    mkdir -p $REMOTE_DIR/build
    tar -xzf - -C $REMOTE_DIR/build
    cat > $REMOTE_DIR/build/Dockerfile <<\"EOF\"
FROM $parent_image
USER root
RUN rm -rf /usr/share/nginx/html/*
COPY --chown=appuser:appuser web-dist /usr/share/nginx/html
COPY --chown=appuser:appuser nginx.kaneo.conf /etc/nginx/conf.d/default.conf
USER 1001:0
EOF
    docker build -t $target_image $REMOTE_DIR/build
    rm -rf $REMOTE_DIR/build
  '"
  rm -rf "$stage"

  switch_image "$target_image" "$record_history"
  wait_healthy "$expected_entry"
  prune_images "$target_image"
  echo "==> Deployed $target_image to $SITE_URL ($expected_entry)"
}

deploy_full_payload() {
  local target_image="$1"
  local record_history="${2:-1}"
  local expected_entry stage
  expected_entry="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)"
  [[ -n "$expected_entry" ]] || die "Could not find /assets/index-*.js in apps/web/dist/index.html"

  stage="$(mktemp -d)"
  mkdir -p "$stage/web-dist" "$stage/app/apps/api" "$stage/app/packages" "$stage/app/plugins/gantt"
  cp -R apps/web/dist/. "$stage/web-dist/"
  cp apps/web/nginx.kaneo.conf "$stage/nginx.kaneo.conf"
  cp apps/api/package.json "$stage/app/apps/api/package.json"
  cp -R apps/api/dist "$stage/app/apps/api/dist"
  cp -R apps/api/drizzle "$stage/app/apps/api/drizzle"
  for pkg in email permissions importers mcp plugin-sdk plugin-loader cli; do
    mkdir -p "$stage/app/packages/$pkg"
    cp "packages/$pkg/package.json" "$stage/app/packages/$pkg/package.json"
    cp -R "packages/$pkg/dist" "$stage/app/packages/$pkg/dist"
  done
  cp plugins/gantt/package.json "$stage/app/plugins/gantt/package.json"
  cp -R plugins/gantt/dist "$stage/app/plugins/gantt/dist"

  cat > "$stage/Dockerfile" <<EOF
FROM $BASE_IMAGE
USER root
RUN rm -rf /usr/share/nginx/html/* /app/apps/api/dist /app/apps/api/drizzle
COPY --chown=appuser:appuser web-dist /usr/share/nginx/html
COPY --chown=appuser:appuser nginx.kaneo.conf /etc/nginx/conf.d/default.conf
COPY --chown=appuser:appuser app/apps/api/package.json /app/apps/api/package.json
COPY --chown=appuser:appuser app/apps/api/dist /app/apps/api/dist
COPY --chown=appuser:appuser app/apps/api/drizzle /app/apps/api/drizzle
COPY --chown=appuser:appuser app/packages/email/package.json /app/packages/email/package.json
COPY --chown=appuser:appuser app/packages/email/dist /app/packages/email/dist
COPY --chown=appuser:appuser app/packages/permissions/package.json /app/packages/permissions/package.json
COPY --chown=appuser:appuser app/packages/permissions/dist /app/packages/permissions/dist
COPY --chown=appuser:appuser app/packages/importers/package.json /app/packages/importers/package.json
COPY --chown=appuser:appuser app/packages/importers/dist /app/packages/importers/dist
COPY --chown=appuser:appuser app/packages/mcp/package.json /app/packages/mcp/package.json
COPY --chown=appuser:appuser app/packages/mcp/dist /app/packages/mcp/dist
COPY --chown=appuser:appuser app/packages/plugin-sdk/package.json /app/packages/plugin-sdk/package.json
COPY --chown=appuser:appuser app/packages/plugin-sdk/dist /app/packages/plugin-sdk/dist
COPY --chown=appuser:appuser app/packages/plugin-loader/package.json /app/packages/plugin-loader/package.json
COPY --chown=appuser:appuser app/packages/plugin-loader/dist /app/packages/plugin-loader/dist
COPY --chown=appuser:appuser app/packages/cli/package.json /app/packages/cli/package.json
COPY --chown=appuser:appuser app/packages/cli/dist /app/packages/cli/dist
COPY --chown=appuser:appuser app/plugins/gantt/package.json /app/plugins/gantt/package.json
COPY --chown=appuser:appuser app/plugins/gantt/dist /app/plugins/gantt/dist
RUN mkdir -p /app/apps/api/node_modules/@kaneo /app/packages/plugin-loader/node_modules/@kaneo && \\
  ln -sfn ../../../../packages/plugin-sdk /app/apps/api/node_modules/@kaneo/plugin-sdk && \\
  ln -sfn ../../../../packages/plugin-loader /app/apps/api/node_modules/@kaneo/plugin-loader && \\
  ln -sfn ../../../../plugins/gantt /app/apps/api/node_modules/@kaneo/gantt && \\
  ln -sfn ../../../plugin-sdk /app/packages/plugin-loader/node_modules/@kaneo/plugin-sdk && \\
  semver_dir=\$(ls -d /app/node_modules/.pnpm/semver@*/node_modules/semver 2>/dev/null | head -n 1) && \\
  if [ -n "\$semver_dir" ]; then \\
    ln -sfn "\$semver_dir" /app/apps/api/node_modules/semver && \\
    ln -sfn "\$semver_dir" /app/packages/plugin-loader/node_modules/semver; \\
  fi && \\
  chown -h appuser:appuser /app/apps/api/node_modules/@kaneo/plugin-sdk /app/apps/api/node_modules/@kaneo/plugin-loader /app/apps/api/node_modules/@kaneo/gantt /app/packages/plugin-loader/node_modules/@kaneo/plugin-sdk
USER 1001:0
RUN cd /app/apps/api && \\
  node -e "const fs=require('fs');for(const m of ['email','permissions','importers','plugin-sdk','plugin-loader','gantt']){fs.accessSync('node_modules/@kaneo/'+m+'/dist/index.js')}fs.accessSync('node_modules/@kaneo/gantt/dist/web/index.js');fs.accessSync('/app/packages/cli/dist/kaneo.mjs')" && \\
  node -e "require.resolve('semver')" && \\
  node --input-type=module -e "import '@kaneo/plugin-loader'; import '@kaneo/plugin-sdk'; import { registerTools } from '@kaneo/mcp/tools'; if (typeof registerTools !== 'function') process.exit(1)"
EOF

  echo "==> Building $target_image on $PVE_HOST CT $CT_ID (FROM $BASE_IMAGE, full stack, bundle $expected_entry)..."
  tar -czf - -C "$stage" . | ssh "$PVE_HOST" "pct exec $CT_ID -- sh -eu -c '
    rm -rf $REMOTE_DIR/build
    mkdir -p $REMOTE_DIR/build
    tar -xzf - -C $REMOTE_DIR/build
    docker build -t $target_image $REMOTE_DIR/build
    rm -rf $REMOTE_DIR/build
  '"
  rm -rf "$stage"

  switch_image "$target_image" "$record_history"
  wait_healthy "$expected_entry"
  prune_images "$target_image"
  echo "==> Deployed full stack $target_image to $SITE_URL ($expected_entry)"
}

cmd_release() {
  local channel="auto"
  local skip_checks=0
  local allow_lockfile=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --web) channel="web" ;;
      --full) channel="full" ;;
      --skip-checks) skip_checks=1 ;;
      --allow-lockfile) allow_lockfile=1 ;;
      *) die "Unknown flag for release: $1" ;;
    esac
    shift
  done

  local branch
  acquire_lock
  branch="$(git branch --show-current)"
  [[ "$branch" == "main" ]] || die "Releases must run from main (current: ${branch:-detached}). Use 'just deploy-preview' for branch testing."

  if ! git diff --quiet -- "${SERVER_PATHS[@]}" || ! git diff --cached --quiet -- "${SERVER_PATHS[@]}"; then
    die "Uncommitted server/web changes found. Commit them to main first, or use 'just deploy-preview'."
  fi
  local untracked
  untracked="$(git ls-files --others --exclude-standard -- "${SERVER_PATHS[@]}")"
  [[ -z "$untracked" ]] || die "Untracked server/web files found:\n$untracked"

  local last_tag changed_files="" need_db_backup=0
  last_tag="$(git tag -l 'deploy/*' --sort=-creatordate | head -n 1)"
  if [[ -n "$last_tag" ]]; then
    changed_files="$(git diff --name-only "$last_tag..HEAD")"
    echo "==> Changes since $last_tag:"
    if [[ -n "$changed_files" ]]; then
      printf '    %s\n' $changed_files
    else
      echo "    (none)"
    fi
  else
    echo "==> First versioned release (no previous deploy/* tag)"
  fi

  if [[ "$allow_lockfile" -eq 0 ]] && printf '%s\n' "$changed_files" | grep -qE '^(pnpm-lock\.yaml|Dockerfile\.kaneo)$'; then
    die "pnpm-lock.yaml or Dockerfile.kaneo changed since $last_tag. Rebuild the base image first (or pass --allow-lockfile if runtime deps did not change)."
  fi

  if [[ "$channel" == "auto" ]]; then
    if printf '%s\n' "$changed_files" | grep -qE '^(apps/api/|packages/|plugins/)'; then
      channel="full"
    else
      channel="web"
    fi
  fi

  if [[ "$channel" == "full" ]] && printf '%s\n' "$changed_files" | grep -qE '^apps/api/drizzle/'; then
    need_db_backup=1
  fi

  echo "==> Selected channel: $channel"

  ensure_deps
  if [[ "$skip_checks" -eq 0 ]]; then
    ensure_workspace_packages
    echo "==> Running typecheck..."
    corepack pnpm --filter @kaneo/web typecheck
    if [[ "$channel" == "full" ]]; then
      corepack pnpm --filter @kaneo/api typecheck
    fi
  fi

  local stamp sha version_tag target_image
  stamp="$(date +%Y%m%d-%H%M)"
  sha="$(git rev-parse --short=7 HEAD)"
  version_tag="${stamp}-${sha}"
  target_image="${IMAGE_REPO}:${version_tag}"

  if [[ "$channel" == "full" ]]; then
    build_api
    build_web
    if [[ "$need_db_backup" -eq 1 ]]; then
      backup_db
    fi
    deploy_full_payload "$target_image" 1
  else
    build_web
    deploy_web_payload "$target_image" 1
  fi

  git tag "deploy/${version_tag}" HEAD
  echo "==> Tagged local commit: deploy/${version_tag}"
}

cmd_preview() {
  acquire_lock
  local sha target_image
  sha="$(git rev-parse --short=7 HEAD)"
  target_image="${IMAGE_REPO}:preview-${sha}"
  build_web
  deploy_web_payload "$target_image" 0
}

cmd_rollback() {
  acquire_lock
  local requested="${1:-}"
  local target_image
  if [[ -n "$requested" ]]; then
    if [[ "$requested" == *:* ]]; then
      target_image="$requested"
    else
      target_image="${IMAGE_REPO}:${requested}"
    fi
  else
    target_image="$(remote "
      cd $REMOTE_DIR
      if [ -f .release-history ] && [ \$(wc -l < .release-history) -ge 2 ]; then
        tail -n 2 .release-history | head -n 1
      else
        echo '$BASE_IMAGE'
      fi
    ")"
  fi

  echo "==> Rolling back $PVE_HOST CT $CT_ID to $target_image..."
  switch_image "$target_image" 1
  wait_healthy
  echo "==> Rolled back to $target_image"
}

cmd_rollback_upstream() {
  acquire_lock
  echo "==> Rolling back $PVE_HOST CT $CT_ID to upstream $BASE_IMAGE..."
  switch_image "$BASE_IMAGE" 1
  wait_healthy
  echo "==> Rolled back to $BASE_IMAGE"
}

cmd_releases() {
  remote "
    cd $REMOTE_DIR
    echo '=== Current image ==='
    docker inspect kaneo-kaneo-1 --format '{{.Config.Image}} (created {{.Created}})' 2>/dev/null || true
    echo '=== Release history ==='
    if [ -f .release-history ]; then
      tail -n 10 .release-history
    else
      echo '(no history yet)'
    fi
    echo '=== Local images ==='
    docker images --format 'table {{.Repository}}:{{.Tag}}\t{{.Size}}\t{{.CreatedSince}}' '$IMAGE_REPO'
  "
}

cmd_status() {
  remote "
    cd $REMOTE_DIR
    docker compose ps
    echo '---'
    echo -n 'Image:  '
    docker inspect kaneo-kaneo-1 --format '{{.Config.Image}}' 2>/dev/null || true
    echo -n 'Bundle: '
    wget -Y off -qO- http://127.0.0.1:5173/ | grep -oE '/assets/index-[^\"]+\.js' | head -n 1
    echo -n 'Health: '
    wget -Y off -qO- http://127.0.0.1:5173/api/health
    echo
  "
}

cmd_logs() {
  remote "cd $REMOTE_DIR && docker compose logs -f --tail=100 kaneo"
}

case "${1:-}" in
  release) shift; cmd_release "$@" ;;
  preview) shift; cmd_preview "$@" ;;
  rollback) shift; cmd_rollback "$@" ;;
  rollback-upstream) cmd_rollback_upstream ;;
  backup-db) backup_db ;;
  releases) cmd_releases ;;
  status) cmd_status ;;
  logs) cmd_logs ;;
  *) die "Usage: $0 {release|preview|rollback|rollback-upstream|backup-db|releases|status|logs}" ;;
esac
