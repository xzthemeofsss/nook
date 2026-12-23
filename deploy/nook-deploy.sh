#!/usr/bin/env bash
set -euo pipefail

PVE_HOST="${NOOK_PVE_HOST:-pve}"
CT_ID="${NOOK_CT_ID:-136}"
PG_CT_ID="${NOOK_PG_CT_ID:-111}"
PG_DB="${NOOK_PG_DB:-nook}"
REMOTE_DIR="/opt/nook"
SITE_URL="${NOOK_SITE_URL:-https://nook.neight.site}"
KEEP_RELEASES="${NOOK_KEEP_RELEASES:-5}"
KEEP_BACKUPS="${NOOK_KEEP_BACKUPS:-10}"
LOCK_DIR="${TMPDIR:-/tmp}/nook-deploy.lock"
LOCK_OWNED=0
SSH_CONTROL_PATH="${TMPDIR:-/tmp}/nook-deploy-ssh-$$.sock"
SSH_OPTS=(-o ControlMaster=auto -o ControlPersist=30 -o "ControlPath=$SSH_CONTROL_PATH")
ACTIVE_CHILD_PIDS=()

SERVER_PATHS=(apps packages plugins i18n justfile deploy pnpm-lock.yaml pnpm-workspace.yaml patches package.json)
API_WORKSPACE_PACKAGES=(email permissions importers mcp plugin-sdk plugin-loader cli)

die() {
  echo "ERROR: $*" >&2
  exit 1
}

cleanup() {
  if [[ "${#ACTIVE_CHILD_PIDS[@]}" -gt 0 ]]; then
    kill "${ACTIVE_CHILD_PIDS[@]}" >/dev/null 2>&1 || true
    ACTIVE_CHILD_PIDS=()
  fi
  if [[ -S "$SSH_CONTROL_PATH" ]]; then
    ssh -o "ControlPath=$SSH_CONTROL_PATH" -O exit "$PVE_HOST" >/dev/null 2>&1 || true
  fi
  if [[ "$LOCK_OWNED" -eq 1 ]]; then
    rmdir "$LOCK_DIR" 2>/dev/null || true
    LOCK_OWNED=0
  fi
}

trap cleanup EXIT INT TERM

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
}

pve_ssh() {
  ssh "${SSH_OPTS[@]}" "$PVE_HOST" "$@"
}

remote() {
  pve_ssh "pct exec $CT_ID -- sh -eu -c $(printf '%q' "$1")"
}

pg_remote() {
  pve_ssh "pct exec $PG_CT_ID -- sh -eu -c $(printf '%q' "$1")"
}

sha256_stdin() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 | awk '{print $1}'
  else
    sha256sum | awk '{print $1}'
  fi
}

compute_deps_hash() {
  local files=()
  files+=(package.json pnpm-lock.yaml pnpm-workspace.yaml apps/api/package.json plugins/gantt/package.json)
  while IFS= read -r f; do
    [[ -n "$f" ]] && files+=("$f")
  done < <(LC_ALL=C find packages -maxdepth 2 -name package.json | LC_ALL=C sort)
  if [[ -d patches ]]; then
    while IFS= read -r f; do
      [[ -n "$f" ]] && files+=("$f")
    done < <(LC_ALL=C find patches -type f | LC_ALL=C sort)
  fi
  for f in "${files[@]}"; do
    printf '%s\n' "$f"
    cat "$f"
  done | sha256_stdin
}

run_pnpm() {
  if [[ "${CI:-}" == "true" ]] && command -v pnpm >/dev/null 2>&1; then
    pnpm "$@"
  else
    corepack pnpm "$@"
  fi
}

ensure_deps() {
  local lock_hash stored_hash=""
  lock_hash="$(sha256_stdin < pnpm-lock.yaml)"
  if [[ -f node_modules/.nook-lock-hash ]]; then
    stored_hash="$(cat node_modules/.nook-lock-hash 2>/dev/null || true)"
  fi
  if [[ ! -d node_modules || "$lock_hash" != "$stored_hash" ]]; then
    echo "==> Installing local dependencies..."
    HUSKY=0 run_pnpm install --frozen-lockfile --prefer-offline
    printf '%s\n' "$lock_hash" > node_modules/.nook-lock-hash
  fi
}

build_dependencies() {
  echo "==> Building workspace packages..."
  ./node_modules/.bin/vp run --fail-if-no-match --filter "./packages/*" --filter "./plugins/*" build
}

ensure_workspace_packages() {
  if [[ ! -f packages/importers/dist/index.js || ! -f packages/email/dist/index.js || ! -f packages/plugin-loader/dist/index.js || ! -f packages/plugin-sdk/dist/index.js ]]; then
    build_dependencies
  fi
}

typecheck_web() {
  (cd apps/web && ../../node_modules/.bin/tsc --noEmit -p tsconfig.app.json && ../../node_modules/.bin/tsc --noEmit -p tsconfig.node.json)
}

typecheck_api() {
  (cd apps/api && ../../node_modules/.bin/tsc --noEmit -p tsconfig.json)
}

build_web_bundle() {
  (cd apps/web && ../../node_modules/.bin/vp build)
  find apps/web/dist -type f -name '*.map' -delete
}

build_api_bundle() {
  (cd apps/api && ../../node_modules/.bin/vp run compile)
}

build_web() {
  ensure_deps
  ensure_workspace_packages
  echo "==> Building @kaneo/web..."
  build_web_bundle
}

backup_db() {
  local stamp
  stamp="$(date +%Y%m%d-%H%M%S)"
  echo "==> Backing up PostgreSQL database '$PG_DB' from $PVE_HOST CT $PG_CT_ID to CT $CT_ID..."
  pve_ssh "
    set -euo pipefail
    pct exec $CT_ID -- mkdir -p $REMOTE_DIR/backups
    tmp_file='$REMOTE_DIR/backups/nook-${stamp}.sql.gz.tmp'
    final_file='$REMOTE_DIR/backups/nook-${stamp}.sql.gz'
    pct exec $PG_CT_ID -- su - postgres -c 'pg_dump --no-owner --no-privileges $PG_DB' \
      | gzip -1 -c \
      | pct exec $CT_ID -- sh -eu -c \"cat > '\$tmp_file'\"
    pct exec $CT_ID -- sh -eu -c \"
      test -s '\$tmp_file'
      mv '\$tmp_file' '\$final_file'
      chown nook:nook '\$final_file'
      ls -1t $REMOTE_DIR/backups/nook-*.sql.gz 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f
      ls -lh '\$final_file'
    \"
  "
}

wait_api_healthy() {
  remote "
    echo '==> Waiting for nook-api health check...'
    for i in \$(seq 1 45); do
      if curl -fsS --max-time 5 http://127.0.0.1:1337/api/health >/dev/null 2>&1; then
        echo '==> nook-api is healthy'
        exit 0
      fi
      sleep 1
    done
    echo 'ERROR: nook-api failed to become healthy' >&2
    journalctl -u nook-api.service -n 50 --no-pager >&2 || true
    exit 1
  "
}

verify_live_site() {
  local expected_entry="${1:-}"
  local live_health live_entry
  live_health="$(curl -fsS --max-time 10 "$SITE_URL/api/health")" || die "Public health check failed: $SITE_URL/api/health"
  echo "==> Public health: $live_health"
  if [[ -n "$expected_entry" ]]; then
    live_entry="$(curl -fsS --max-time 10 "$SITE_URL/" | grep -oE '/assets/index-[^"]+\.js' | head -n 1)"
    echo "==> Live bundle: $live_entry"
    if [[ "$live_entry" != "$expected_entry" ]]; then
      die "Expected live bundle $expected_entry but $SITE_URL returned ${live_entry:-<empty>}"
    fi
  fi
}

record_release_history() {
  local version_tag="$1"
  remote "
    touch $REMOTE_DIR/.release-history
    chown nook:nook $REMOTE_DIR/.release-history
    last=\$(tail -n 1 $REMOTE_DIR/.release-history || true)
    if [ \"\$last\" != '$version_tag' ]; then
      printf '%s\n' '$version_tag' >> $REMOTE_DIR/.release-history
    fi
  "
}

prune_releases() {
  remote "
    keep_list=\$(mktemp)
    if [ -L $REMOTE_DIR/web/current ]; then
      basename \"\$(readlink -f $REMOTE_DIR/web/current)\" >> \"\$keep_list\"
    fi
    if [ -f $REMOTE_DIR/api/current-release ]; then
      cat $REMOTE_DIR/api/current-release >> \"\$keep_list\"
    fi
    if [ -f $REMOTE_DIR/.release-history ]; then
      tail -n $KEEP_RELEASES $REMOTE_DIR/.release-history >> \"\$keep_list\"
    fi
    for kind in web api; do
      dir=$REMOTE_DIR/\$kind/releases
      [ -d \"\$dir\" ] || continue
      for entry in \"\$dir\"/*; do
        [ -e \"\$entry\" ] || continue
        name=\$(basename \"\$entry\")
        if ! grep -Fxq \"\$name\" \"\$keep_list\"; then
          rm -rf \"\$entry\"
        fi
      done
    done
    rm -f \"\$keep_list\"
  "
}

sync_runtime_deps() {
  local force_reinstall="${1:-0}"
  local local_hash remote_hash stage
  local_hash="$(compute_deps_hash)"
  remote_hash="$(remote "cat $REMOTE_DIR/runtime/.deps-hash 2>/dev/null || true")"

  if [[ "$force_reinstall" -eq 0 && "$local_hash" == "$remote_hash" ]]; then
    echo "==> Runtime node_modules up to date (hash ${local_hash:0:12})"
    return 0
  fi

  echo "==> Syncing runtime manifests and installing production node_modules on CT $CT_ID..."
  stage="$(mktemp -d)"
  chmod 755 "$stage"
  cp package.json pnpm-lock.yaml pnpm-workspace.yaml "$stage/"
  if [[ -d patches ]]; then
    cp -R patches "$stage/patches"
  fi
  mkdir -p "$stage/apps/api" "$stage/plugins/gantt"
  cp apps/api/package.json "$stage/apps/api/package.json"
  cp plugins/gantt/package.json "$stage/plugins/gantt/package.json"
  for pkg_json in packages/*/package.json; do
    pkg_dir="$(dirname "$pkg_json")"
    mkdir -p "$stage/$pkg_dir"
    cp "$pkg_json" "$stage/$pkg_json"
  done

  tar -cf - -C "$stage" . | gzip -1 | pve_ssh "pct exec $CT_ID -- sh -eu -c '
    mkdir -p $REMOTE_DIR/runtime
    rm -rf $REMOTE_DIR/runtime/patches
    tar --no-same-permissions -xzf - -C $REMOTE_DIR/runtime
    chown nook:nook $REMOTE_DIR/runtime
    chmod 755 $REMOTE_DIR/runtime
    chown -R nook:nook $REMOTE_DIR/runtime/package.json $REMOTE_DIR/runtime/pnpm-lock.yaml $REMOTE_DIR/runtime/pnpm-workspace.yaml $REMOTE_DIR/runtime/apps $REMOTE_DIR/runtime/packages $REMOTE_DIR/runtime/plugins
    [ -d $REMOTE_DIR/runtime/patches ] && chown -R nook:nook $REMOTE_DIR/runtime/patches
    su -s /bin/sh nook -c \"export HOME=$REMOTE_DIR; cd $REMOTE_DIR/runtime && HUSKY=0 NODE_ENV=production pnpm install --prod --frozen-lockfile --no-optional\"
    printf \"%s\n\" \"$local_hash\" > $REMOTE_DIR/runtime/.deps-hash
    chown nook:nook $REMOTE_DIR/runtime/.deps-hash
  '"
  rm -rf "$stage"
}

stage_and_activate_web() {
  local version_tag="$1"
  local expected_entry stage
  expected_entry="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)"
  [[ -n "$expected_entry" ]] || die "Could not find /assets/index-*.js in apps/web/dist/index.html"

  stage="$(mktemp -d)"
  chmod 755 "$stage"
  mkdir -p "$stage/web-dist"
  cp -R apps/web/dist/. "$stage/web-dist/"
  cp apps/web/env.awk "$stage/env.awk"

  echo "==> Deploying web release $version_tag to $PVE_HOST CT $CT_ID (bundle $expected_entry)..."
  tar -cf - -C "$stage" . | gzip -1 | pve_ssh "pct exec $CT_ID -- sh -eu -c '
    rel_tmp=$REMOTE_DIR/web/releases/$version_tag.tmp
    rel_dir=$REMOTE_DIR/web/releases/$version_tag
    rm -rf \"\$rel_tmp\"
    mkdir -p \"\$rel_tmp\"
    tar --no-same-permissions -xzf - -C \"\$rel_tmp\"
    mv \"\$rel_tmp/env.awk\" $REMOTE_DIR/env.awk
    chown nook:nook $REMOTE_DIR/env.awk
    cp -a \"\$rel_tmp/web-dist/.\" \"\$rel_tmp/\"
    rm -rf \"\$rel_tmp/web-dist\"

    set -a
    . $REMOTE_DIR/.env
    set +a
    KANEO_TURNSTILE_SITE_KEY=\"\${KANEO_TURNSTILE_SITE_KEY:-}\"
    export KANEO_API_URL KANEO_CLIENT_URL KANEO_TURNSTILE_SITE_KEY

    (grep -rlE \"KANEO_(API_URL|CLIENT_URL|TURNSTILE_SITE_KEY)\" \"\$rel_tmp\" --include=\"*.js\" || true) | while IFS= read -r js; do
      [ -n \"\$js\" ] || continue
      awk -f $REMOTE_DIR/env.awk \"\$js\" > \"\$js.tmp\" && mv \"\$js.tmp\" \"\$js\"
    done

    leftovers=\$(grep -rnE \"\\\"KANEO_(API_URL|CLIENT_URL|TURNSTILE_SITE_KEY)(/[-A-Za-z0-9_./]*)?\\\"\" \"\$rel_tmp/assets\" 2>/dev/null | wc -l || true)
    if [ \"\$leftovers\" -ne 0 ]; then
      echo \"ERROR: found \$leftovers unrendered KANEO_* placeholders in \$rel_tmp/assets\" >&2
      exit 1
    fi
    if ! grep -rqF \"\$KANEO_API_URL\" \"\$rel_tmp/assets\"; then
      echo \"ERROR: rendered KANEO_API_URL not found in \$rel_tmp/assets\" >&2
      exit 1
    fi

    awk -v mode=resource -f $REMOTE_DIR/env.awk </dev/null > \"\$rel_tmp/mcp-oauth-resource.json\"
    awk -v mode=authorization -f $REMOTE_DIR/env.awk </dev/null > \"\$rel_tmp/mcp-oauth-authorization.json\"

    chown -R nook:nook \"\$rel_tmp\"
    chmod 755 \"\$rel_tmp\"
    chmod -R a+rX \"\$rel_tmp\"
    rm -rf \"\$rel_dir\"
    mv \"\$rel_tmp\" \"\$rel_dir\"
    ln -sfn \"\$rel_dir\" $REMOTE_DIR/web/current
    chown -h nook:nook $REMOTE_DIR/web/current
  '"
  rm -rf "$stage"
}

stage_and_activate_api() {
  local version_tag="$1"
  local stage
  stage="$(mktemp -d)"
  chmod 755 "$stage"
  mkdir -p "$stage/apps/api" "$stage/packages" "$stage/plugins/gantt"
  cp -R apps/api/dist "$stage/apps/api/dist"
  cp -R apps/api/drizzle "$stage/apps/api/drizzle"
  for pkg in "${API_WORKSPACE_PACKAGES[@]}"; do
    mkdir -p "$stage/packages/$pkg"
    cp -R "packages/$pkg/dist" "$stage/packages/$pkg/dist"
  done
  cp -R plugins/gantt/dist "$stage/plugins/gantt/dist"

  echo "==> Deploying API release $version_tag to $PVE_HOST CT $CT_ID..."
  tar -cf - -C "$stage" . | gzip -1 | pve_ssh "pct exec $CT_ID -- sh -eu -c '
    rel_tmp=$REMOTE_DIR/api/releases/$version_tag.tmp
    rel_dir=$REMOTE_DIR/api/releases/$version_tag
    rm -rf \"\$rel_tmp\"
    mkdir -p \"\$rel_tmp\"
    tar --no-same-permissions -xzf - -C \"\$rel_tmp\"
    chown -R nook:nook \"\$rel_tmp\"
    chmod 755 \"\$rel_tmp\"
    rm -rf \"\$rel_dir\"
    mv \"\$rel_tmp\" \"\$rel_dir\"

    rm -rf $REMOTE_DIR/runtime/apps/api/dist $REMOTE_DIR/runtime/apps/api/drizzle
    cp -a \"\$rel_dir/apps/api/dist\" $REMOTE_DIR/runtime/apps/api/dist
    cp -a \"\$rel_dir/apps/api/drizzle\" $REMOTE_DIR/runtime/apps/api/drizzle
    for pkg in ${API_WORKSPACE_PACKAGES[*]}; do
      rm -rf \"$REMOTE_DIR/runtime/packages/\$pkg/dist\"
      cp -a \"\$rel_dir/packages/\$pkg/dist\" \"$REMOTE_DIR/runtime/packages/\$pkg/dist\"
    done
    rm -rf $REMOTE_DIR/runtime/plugins/gantt/dist
    cp -a \"\$rel_dir/plugins/gantt/dist\" $REMOTE_DIR/runtime/plugins/gantt/dist
  '"
  rm -rf "$stage"

  pve_ssh "pct exec $CT_ID -- su -s /bin/sh nook -c 'cd $REMOTE_DIR/runtime/apps/api && node --input-type=module'" <<'EOF'
import fs from "node:fs";
import "@kaneo/plugin-loader";
import "@kaneo/plugin-sdk";
import { registerTools } from "@kaneo/mcp/tools";

for (const m of ["email", "permissions", "importers", "plugin-sdk", "plugin-loader", "gantt"]) {
  fs.accessSync(`node_modules/@kaneo/${m}/dist/index.js`);
}
fs.accessSync("node_modules/@kaneo/gantt/dist/web/index.js");
fs.accessSync("/opt/nook/runtime/packages/cli/dist/kaneo.mjs");
if (typeof registerTools !== "function") {
  process.exit(1);
}
EOF

  remote "
    printf '%s\n' '$version_tag' > $REMOTE_DIR/api/current-release
    chown nook:nook $REMOTE_DIR/api/current-release
  "
}

deploy_web_payload() {
  local version_tag="$1"
  local record_history="${2:-1}"
  local expected_entry
  expected_entry="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)"

  stage_and_activate_web "$version_tag"
  if [[ "$record_history" == "1" ]]; then
    record_release_history "$version_tag"
  fi
  wait_api_healthy
  verify_live_site "$expected_entry"
  prune_releases
  echo "==> Deployed web release $version_tag to $SITE_URL ($expected_entry, zero-downtime)"
}

deploy_full_payload() {
  local version_tag="$1"
  local record_history="${2:-1}"
  local force_reinstall="${3:-0}"
  local expected_entry
  expected_entry="$(grep -oE '/assets/index-[^"]+\.js' apps/web/dist/index.html | head -n 1)"

  sync_runtime_deps "$force_reinstall"
  stage_and_activate_api "$version_tag"
  stage_and_activate_web "$version_tag"
  if [[ "$record_history" == "1" ]]; then
    record_release_history "$version_tag"
  fi

  echo "==> Restarting nook-api.service on $PVE_HOST CT $CT_ID..."
  remote "systemctl restart nook-api.service"
  wait_api_healthy
  verify_live_site "$expected_entry"
  prune_releases
  echo "==> Deployed full stack release $version_tag to $SITE_URL ($expected_entry)"
}

run_parallel_jobs() {
  local log_dir pids=() names=()
  log_dir="$(mktemp -d)"
  local idx=0
  while [[ $# -gt 0 ]]; do
    local name="$1"
    local fn="$2"
    shift 2
    names+=("$name")
    "$fn" >"$log_dir/$idx.log" 2>&1 &
    pids+=($!)
    ACTIVE_CHILD_PIDS+=($!)
    idx=$((idx + 1))
  done

  local failed=0
  for i in "${!pids[@]}"; do
    if ! wait "${pids[$i]}"; then
      echo "ERROR: step '${names[$i]}' failed:" >&2
      cat "$log_dir/$i.log" >&2
      failed=1
    fi
  done
  ACTIVE_CHILD_PIDS=()
  rm -rf "$log_dir"
  [[ "$failed" -eq 0 ]] || exit 1
}

RELEASE_CHANNEL="web"
RELEASE_NEED_DB_BACKUP=0

resolve_release_plan() {
  local channel="${1:-auto}"
  local last_tag changed_files=""
  RELEASE_NEED_DB_BACKUP=0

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

  if [[ "$channel" == "auto" ]]; then
    if [[ -z "$last_tag" ]] || printf '%s\n' "$changed_files" | grep -qE '^(apps/api/|packages/|plugins/|pnpm-lock\.yaml|pnpm-workspace\.yaml|patches/|package\.json)'; then
      channel="full"
    else
      channel="web"
    fi
  fi

  if [[ "$channel" == "full" ]] && printf '%s\n' "$changed_files" | grep -qE '^apps/api/drizzle/'; then
    RELEASE_NEED_DB_BACKUP=1
  fi

  RELEASE_CHANNEL="$channel"
  echo "==> Selected channel: $RELEASE_CHANNEL"
}

cmd_build_artifact() {
  local output_path="${1:-}"
  [[ -n "$output_path" ]] || die "Usage: $0 build-artifact <output.tar.gz> [--web|--full] [--skip-checks]"
  shift

  local channel="auto"
  local skip_checks=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --web) channel="web" ;;
      --full) channel="full" ;;
      --skip-checks) skip_checks=1 ;;
      *) die "Unknown flag for build-artifact: $1" ;;
    esac
    shift
  done

  resolve_release_plan "$channel"
  channel="$RELEASE_CHANNEL"

  ensure_deps
  if [[ "$channel" == "full" ]]; then
    build_dependencies
  else
    ensure_workspace_packages
  fi

  local jobs=()
  if [[ "$skip_checks" -eq 0 ]]; then
    jobs+=("typecheck:web" typecheck_web)
    if [[ "$channel" == "full" ]]; then
      jobs+=("typecheck:api" typecheck_api)
    fi
  fi
  if [[ "$channel" == "full" ]]; then
    jobs+=("build:api" build_api_bundle)
  fi
  jobs+=("build:web" build_web_bundle)

  echo "==> Running checks and builds in parallel..."
  run_parallel_jobs "${jobs[@]}"

  local commit_sha meta_file
  commit_sha="$(git rev-parse HEAD)"
  meta_file="release-meta.env"
  cat > "$meta_file" <<EOF
CHANNEL=$channel
NEED_DB_BACKUP=$RELEASE_NEED_DB_BACKUP
COMMIT_SHA=$commit_sha
EOF

  local tar_entries=("$meta_file" "apps/web/dist")
  if [[ "$channel" == "full" ]]; then
    tar_entries+=("apps/api/dist" "plugins/gantt/dist")
    for pkg in "${API_WORKSPACE_PACKAGES[@]}"; do
      tar_entries+=("packages/$pkg/dist")
    done
  fi

  mkdir -p "$(dirname "$output_path")"
  tar -czf "$output_path" "${tar_entries[@]}"
  rm -f "$meta_file"
  echo "==> Packaged $channel release artifact for ${commit_sha:0:7}:"
  ls -lh "$output_path"
}

cmd_deploy_artifact() {
  local input_path="${1:-}"
  [[ -n "$input_path" ]] || die "Usage: $0 deploy-artifact <input.tar.gz> [--reinstall-deps]"
  [[ -f "$input_path" ]] || die "Artifact not found: $input_path"
  shift

  local force_reinstall=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --reinstall-deps) force_reinstall=1 ;;
      *) die "Unknown flag for deploy-artifact: $1" ;;
    esac
    shift
  done

  acquire_lock

  echo "==> Extracting release artifact $input_path..."
  tar -xzf "$input_path"

  [[ -f release-meta.env ]] || die "Artifact is missing release-meta.env"
  local CHANNEL="" NEED_DB_BACKUP=0 COMMIT_SHA=""
  # shellcheck disable=SC1091
  . ./release-meta.env
  rm -f release-meta.env

  local head_sha
  head_sha="$(git rev-parse HEAD)"
  if [[ "$COMMIT_SHA" != "$head_sha" ]]; then
    die "Artifact commit ($COMMIT_SHA) does not match checked out HEAD ($head_sha)"
  fi

  echo "==> Deploying prebuilt $CHANNEL artifact for ${head_sha:0:7} (db backup: $NEED_DB_BACKUP)..."

  if [[ "$NEED_DB_BACKUP" -eq 1 ]]; then
    backup_db
  fi

  local stamp sha version_tag
  stamp="$(date +%Y%m%d-%H%M)"
  sha="$(git rev-parse --short=7 HEAD)"
  version_tag="${stamp}-${sha}"

  if [[ "$CHANNEL" == "full" ]]; then
    deploy_full_payload "$version_tag" 1 "$force_reinstall"
  elif [[ "$CHANNEL" == "web" ]]; then
    deploy_web_payload "$version_tag" 1
  else
    die "Unknown artifact channel: $CHANNEL"
  fi

  git tag -f "deploy/${version_tag}" HEAD
  echo "==> Tagged local commit: deploy/${version_tag}"
}

cmd_release() {
  local channel="auto"
  local skip_checks=0
  local force_reinstall=0
  local ci_mode=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --web) channel="web" ;;
      --full) channel="full" ;;
      --skip-checks) skip_checks=1 ;;
      --reinstall-deps) force_reinstall=1 ;;
      --ci) ci_mode=1 ;;
      --allow-lockfile) ;; # Legacy flag kept as no-op: runtime deps sync automatically
      *) die "Unknown flag for release: $1" ;;
    esac
    shift
  done

  local branch
  acquire_lock
  if [[ "$ci_mode" -eq 0 ]]; then
    branch="$(git branch --show-current)"
    [[ "$branch" == "main" ]] || die "Releases must run from main (current: ${branch:-detached}). Use 'just deploy-preview' for branch testing."

    if ! git diff --quiet -- "${SERVER_PATHS[@]}" || ! git diff --cached --quiet -- "${SERVER_PATHS[@]}"; then
      die "Uncommitted server/web changes found. Commit them to main first, or use 'just deploy-preview'."
    fi
    local untracked
    untracked="$(git ls-files --others --exclude-standard -- "${SERVER_PATHS[@]}")"
    [[ -z "$untracked" ]] || die "Untracked server/web files found:\n$untracked"
  fi

  resolve_release_plan "$channel"
  channel="$RELEASE_CHANNEL"
  local need_db_backup="$RELEASE_NEED_DB_BACKUP"

  ensure_deps
  if [[ "$channel" == "full" ]]; then
    build_dependencies
  else
    ensure_workspace_packages
  fi

  local jobs=()
  if [[ "$skip_checks" -eq 0 ]]; then
    jobs+=("typecheck:web" typecheck_web)
    if [[ "$channel" == "full" ]]; then
      jobs+=("typecheck:api" typecheck_api)
    fi
  fi
  if [[ "$channel" == "full" ]]; then
    jobs+=("build:api" build_api_bundle)
    if [[ "$need_db_backup" -eq 1 ]]; then
      jobs+=("backup:db" backup_db)
    fi
  fi
  jobs+=("build:web" build_web_bundle)

  echo "==> Running checks and builds in parallel..."
  run_parallel_jobs "${jobs[@]}"

  local stamp sha version_tag
  stamp="$(date +%Y%m%d-%H%M)"
  sha="$(git rev-parse --short=7 HEAD)"
  version_tag="${stamp}-${sha}"

  if [[ "$channel" == "full" ]]; then
    deploy_full_payload "$version_tag" 1 "$force_reinstall"
  else
    deploy_web_payload "$version_tag" 1
  fi

  git tag -f "deploy/${version_tag}" HEAD
  echo "==> Tagged local commit: deploy/${version_tag}"
}

cmd_preview() {
  acquire_lock
  local sha version_tag
  sha="$(git rev-parse --short=7 HEAD)"
  version_tag="preview-${sha}"
  build_web
  deploy_web_payload "$version_tag" 0
}

cmd_rollback() {
  acquire_lock
  local requested="${1:-}"
  local target_tag
  if [[ -n "$requested" ]]; then
    target_tag="${requested#nook:}"
  else
    target_tag="$(remote "
      if [ -f $REMOTE_DIR/.release-history ] && [ \$(wc -l < $REMOTE_DIR/.release-history) -ge 2 ]; then
        tail -n 2 $REMOTE_DIR/.release-history | head -n 1
      fi
    ")"
    [[ -n "$target_tag" ]] || die "No previous release found in $REMOTE_DIR/.release-history"
  fi

  echo "==> Rolling back $PVE_HOST CT $CT_ID to $target_tag..."
  remote "
    has_web=0
    has_api=0
    [ -d $REMOTE_DIR/web/releases/$target_tag ] && has_web=1
    [ -d $REMOTE_DIR/api/releases/$target_tag ] && has_api=1
    if [ \"\$has_web\" -eq 0 ] && [ \"\$has_api\" -eq 0 ]; then
      echo 'ERROR: release $target_tag not found on CT $CT_ID' >&2
      echo 'Available web releases:' >&2
      ls -1 $REMOTE_DIR/web/releases >&2 || true
      echo 'Available api releases:' >&2
      ls -1 $REMOTE_DIR/api/releases >&2 || true
      exit 1
    fi

    if [ \"\$has_api\" -eq 1 ]; then
      echo '==> Restoring API release $target_tag...'
      rm -rf $REMOTE_DIR/runtime/apps/api/dist $REMOTE_DIR/runtime/apps/api/drizzle
      cp -a $REMOTE_DIR/api/releases/$target_tag/apps/api/dist $REMOTE_DIR/runtime/apps/api/dist
      cp -a $REMOTE_DIR/api/releases/$target_tag/apps/api/drizzle $REMOTE_DIR/runtime/apps/api/drizzle
      for pkg in ${API_WORKSPACE_PACKAGES[*]}; do
        rm -rf \"$REMOTE_DIR/runtime/packages/\$pkg/dist\"
        cp -a \"$REMOTE_DIR/api/releases/$target_tag/packages/\$pkg/dist\" \"$REMOTE_DIR/runtime/packages/\$pkg/dist\"
      done
      rm -rf $REMOTE_DIR/runtime/plugins/gantt/dist
      cp -a $REMOTE_DIR/api/releases/$target_tag/plugins/gantt/dist $REMOTE_DIR/runtime/plugins/gantt/dist
      printf '%s\n' '$target_tag' > $REMOTE_DIR/api/current-release
      chown nook:nook $REMOTE_DIR/api/current-release
    fi

    if [ \"\$has_web\" -eq 1 ]; then
      echo '==> Switching Web release to $target_tag...'
      ln -sfn $REMOTE_DIR/web/releases/$target_tag $REMOTE_DIR/web/current
      chown -h nook:nook $REMOTE_DIR/web/current
    fi

    if [ \"\$has_api\" -eq 1 ]; then
      systemctl restart nook-api.service
    fi
  "

  record_release_history "$target_tag"
  wait_api_healthy
  verify_live_site
  echo "==> Rolled back to $target_tag"
}

cmd_releases() {
  remote "
    echo '=== Active releases ==='
    echo -n 'Web: '
    if [ -L $REMOTE_DIR/web/current ]; then basename \"\$(readlink -f $REMOTE_DIR/web/current)\"; else echo '(unset)'; fi
    echo -n 'API: '
    cat $REMOTE_DIR/api/current-release 2>/dev/null || echo '(unset)'
    echo '=== Release history ==='
    if [ -f $REMOTE_DIR/.release-history ]; then
      tail -n 10 $REMOTE_DIR/.release-history
    else
      echo '(no history yet)'
    fi
    echo '=== Web releases on disk ==='
    ls -1t $REMOTE_DIR/web/releases 2>/dev/null || true
    echo '=== API releases on disk ==='
    ls -1t $REMOTE_DIR/api/releases 2>/dev/null || true
  "
}

cmd_status() {
  remote "
    echo '=== CT $CT_ID Services ==='
    printf 'nook-api: %s\n' \"\$(systemctl is-active nook-api.service || true)\"
    printf 'caddy:    %s\n' \"\$(systemctl is-active caddy.service || true)\"
    echo '---'
    echo -n 'Web release: '
    if [ -L $REMOTE_DIR/web/current ]; then basename \"\$(readlink -f $REMOTE_DIR/web/current)\"; else echo '(unset)'; fi
    echo -n 'API release: '
    cat $REMOTE_DIR/api/current-release 2>/dev/null || echo '(unset)'
    echo -n 'Local API:   '
    curl -fsS --max-time 5 http://127.0.0.1:1337/api/health || echo 'UNHEALTHY'
    echo
    echo -n 'CT Memory:   '
    free -h | awk 'NR==2{print \$3\" / \"\$2\" (avail \"\$7\")\"}'
  "
  pg_remote "
    echo '=== CT $PG_CT_ID PostgreSQL ==='
    pg_isready -q && echo 'Status:  accepting connections' || echo 'Status:  UNAVAILABLE'
    echo -n 'DB Size: '
    su - postgres -c \"psql -At -c \\\"SELECT pg_size_pretty(pg_database_size('$PG_DB'));\\\"\"
  "
  echo "=== Public ($SITE_URL) ==="
  echo -n "Bundle:  "
  curl -fsS --max-time 10 "$SITE_URL/" | grep -oE '/assets/index-[^"]+\.js' | head -n 1
  echo -n "Health:  "
  curl -fsS --max-time 10 "$SITE_URL/api/health"
  echo
}

cmd_logs() {
  pve_ssh "pct exec $CT_ID -- journalctl -u nook-api.service -n 100 -f"
}

case "${1:-}" in
  release) shift; cmd_release "$@" ;;
  build-artifact) shift; cmd_build_artifact "$@" ;;
  deploy-artifact) shift; cmd_deploy_artifact "$@" ;;
  preview) shift; cmd_preview "$@" ;;
  rollback) shift; cmd_rollback "$@" ;;
  backup-db) backup_db ;;
  releases) cmd_releases ;;
  status) cmd_status ;;
  logs) cmd_logs ;;
  *) die "Usage: $0 {release|build-artifact|deploy-artifact|preview|rollback|backup-db|releases|status|logs}" ;;
esac
