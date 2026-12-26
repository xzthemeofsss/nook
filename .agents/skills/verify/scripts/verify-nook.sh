#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"

die() {
  echo "ERROR: $*" >&2
  exit 1
}

find_playwright_python() {
  local candidates=()
  if [[ -n "${NOOK_VERIFY_PYTHON:-}" ]]; then
    candidates+=("$NOOK_VERIFY_PYTHON")
  fi
  candidates+=(
    "$HOME/.local/share/mise/installs/python/3.14.3/bin/python3"
    "$HOME/.local/share/mise/installs/python/latest/bin/python3"
    "$(command -v python3 2>/dev/null || true)"
  )
  for py in "${candidates[@]}"; do
    [[ -n "$py" && -x "$py" ]] || continue
    if "$py" -c "import playwright" >/dev/null 2>&1; then
      printf '%s\n' "$py"
      return 0
    fi
  done
  return 1
}

find_free_port() {
  node -e '
    const net = require("node:net");
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => console.log(port));
    });
  '
}

wait_http_ok() {
  local url="$1"
  local timeout_s="${2:-60}"
  local label="${3:-$url}"
  local i
  for ((i = 0; i < timeout_s * 2; i += 1)); do
    if curl -fsS --max-time 3 "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done
  die "Timed out after ${timeout_s}s waiting for ${label} (${url})"
}

ensure_workspace_packages_built() {
  if [[ ! -f "$REPO_ROOT/packages/permissions/dist/index.js" || ! -f "$REPO_ROOT/packages/plugin-sdk/dist/index.js" ]]; then
    (cd "$REPO_ROOT" && "$REPO_ROOT/node_modules/.bin/vp" run --fail-if-no-match --filter "./packages/*" --filter "./plugins/*" build)
  fi
}

cmd_launch() {
  local mode="auto"
  local web_source="auto"
  local run_id="nook-$(date +%Y%m%d-%H%M%S)-$$"
  local run_dir=""
  local evidence_dir=""
  local web_port=""
  local api_port=""
  local database_url="${NOOK_VERIFY_DATABASE_URL:-}"

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --mode) mode="$2"; shift 2 ;;
      --web-source) web_source="$2"; shift 2 ;;
      --run-id) run_id="$2"; shift 2 ;;
      --run-dir) run_dir="$2"; shift 2 ;;
      --evidence-dir) evidence_dir="$2"; shift 2 ;;
      --web-port) web_port="$2"; shift 2 ;;
      --api-port) api_port="$2"; shift 2 ;;
      --database-url) database_url="$2"; shift 2 ;;
      *) die "Unknown launch flag: $1" ;;
    esac
  done

  run_dir="${run_dir:-/tmp/nook-verify-run-${run_id}}"
  evidence_dir="${evidence_dir:-/tmp/nook-verify-evidence/${run_id}}"
  mkdir -p "$run_dir/logs" "$evidence_dir"

  if [[ "$mode" == "auto" ]]; then
    if [[ -n "$database_url" ]] || (command -v pg_isready >/dev/null 2>&1 && pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1); then
      mode="full-host"
    elif command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
      mode="full-docker"
    else
      mode="web-standin"
    fi
  fi

  local commit_sha
  commit_sha="$(git -C "$REPO_ROOT" rev-parse --short=12 HEAD)"

  if [[ "$mode" == "full-docker" ]]; then
    command -v docker >/dev/null 2>&1 || die "Docker is required for --mode full-docker"
    docker compose -f "$REPO_ROOT/tests/e2e/compose.yml" up --build --wait --wait-timeout 180
    cat >"$run_dir/run.json" <<EOF
{
  "runId": "$run_id",
  "mode": "full-docker",
  "repoRoot": "$REPO_ROOT",
  "commitSha": "$commit_sha",
  "runDir": "$run_dir",
  "evidenceDir": "$evidence_dir",
  "webUrl": "http://127.0.0.1:18173",
  "apiUrl": "http://127.0.0.1:18173",
  "webPort": 18173,
  "apiPort": 18173,
  "composeFile": "$REPO_ROOT/tests/e2e/compose.yml",
  "pids": {}
}
EOF
    wait_http_ok "http://127.0.0.1:18173/api/health" 30 "docker api health"
    echo "RUN_DIR=$run_dir"
    echo "EVIDENCE_DIR=$evidence_dir"
    echo "MODE=$mode"
    echo "WEB_URL=http://127.0.0.1:18173"
    echo "API_URL=http://127.0.0.1:18173"
    return 0
  fi

  web_port="${web_port:-$(find_free_port)}"
  api_port="${api_port:-$(find_free_port)}"
  while [[ "$api_port" == "$web_port" ]]; do
    api_port="$(find_free_port)"
  done

  local web_url="http://127.0.0.1:${web_port}"
  local api_url="http://127.0.0.1:${api_port}"
  local api_pid=""
  local web_pid=""
  local db_name=""
  local state_path=""

  if [[ "$mode" == "full-host" ]]; then
    ensure_workspace_packages_built
    if [[ -z "$database_url" ]]; then
      command -v createdb >/dev/null 2>&1 || die "createdb not found; pass --database-url or install PostgreSQL client tools"
      db_name="kaneo_verify_${run_id//[^a-zA-Z0-9]/_}"
      createdb -h 127.0.0.1 -p 5432 "$db_name"
      database_url="postgresql://127.0.0.1:5432/${db_name}"
    fi
    local auth_secret
    auth_secret="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
    (
      cd "$REPO_ROOT/apps/api"
      exec env \
        NOOK_API_PORT="$api_port" \
        DATABASE_URL="$database_url" \
        AUTH_SECRET="$auth_secret" \
        KANEO_API_URL="$api_url" \
        KANEO_CLIENT_URL="$web_url" \
        CORS_ORIGINS="$web_url" \
        DISABLE_REGISTRATION="false" \
        DISABLE_WORKSPACE_CREATION="false" \
        DISABLE_EMAIL_OTP_SIGN_IN="true" \
        "$REPO_ROOT/apps/api/node_modules/.bin/tsx" "$SCRIPT_DIR/api-launcher.ts"
    ) >"$run_dir/logs/api.log" 2>&1 &
    api_pid="$!"
    wait_http_ok "${api_url}/api/health" 60 "full-host api health"
  elif [[ "$mode" == "web-standin" ]]; then
    state_path="$run_dir/standin-state.json"
    env \
      NOOK_API_PORT="$api_port" \
      NOOK_WEB_ORIGIN="$web_url" \
      NOOK_STANDIN_STATE="$state_path" \
      NOOK_COMMIT_SHA="$commit_sha" \
      node "$SCRIPT_DIR/api-standin.mjs" >"$run_dir/logs/api.log" 2>&1 &
    api_pid="$!"
    wait_http_ok "${api_url}/api/health" 20 "web-standin api health"
  else
    die "Unsupported --mode: $mode (use auto, full-docker, full-host, or web-standin)"
  fi

  if [[ "$web_source" == "auto" ]]; then
    if [[ -f "$REPO_ROOT/apps/web/node_modules/@fontsource-variable/inter/standard.css" ]]; then
      web_source="dev"
    elif [[ -f "$REPO_ROOT/apps/web/dist/index.html" ]]; then
      web_source="dist"
    else
      web_source="dev"
    fi
  fi

  if [[ "$web_source" == "dev" ]]; then
    (
      cd "$REPO_ROOT/apps/web"
      exec env \
        VITE_API_URL="$api_url" \
        VITE_CLIENT_URL="$web_url" \
        "$REPO_ROOT/node_modules/.bin/vp" dev --host 127.0.0.1 --port "$web_port" --strictPort
    ) >"$run_dir/logs/web.log" 2>&1 &
    web_pid="$!"
  elif [[ "$web_source" == "dist" ]]; then
    [[ -f "$REPO_ROOT/apps/web/dist/index.html" ]] || die "apps/web/dist/index.html not found; build web or pass --web-source dev"
    local dist_copy="$run_dir/web-dist"
    cp -R "$REPO_ROOT/apps/web/dist" "$dist_copy"
    (
      export KANEO_API_URL="$api_url"
      export KANEO_CLIENT_URL="$web_url"
      export KANEO_TURNSTILE_SITE_KEY=""
      while IFS= read -r js_file; do
        [[ -n "$js_file" ]] || continue
        awk -f "$REPO_ROOT/apps/web/env.awk" "$js_file" >"${js_file}.tmp" && mv "${js_file}.tmp" "$js_file"
      done < <(grep -rlE 'KANEO_(API_URL|CLIENT_URL|TURNSTILE_SITE_KEY)' "$dist_copy" --include='*.js' || true)
    )
    env \
      NOOK_WEB_PORT="$web_port" \
      NOOK_WEB_DIST_DIR="$dist_copy" \
      node "$SCRIPT_DIR/web-dist-server.mjs" >"$run_dir/logs/web.log" 2>&1 &
    web_pid="$!"
  else
    die "Unsupported --web-source: $web_source (use auto, dev, or dist)"
  fi

  cat >"$run_dir/run.json" <<EOF
{
  "runId": "$run_id",
  "mode": "$mode",
  "webSource": "$web_source",
  "repoRoot": "$REPO_ROOT",
  "commitSha": "$commit_sha",
  "runDir": "$run_dir",
  "evidenceDir": "$evidence_dir",
  "webUrl": "$web_url",
  "apiUrl": "$api_url",
  "webPort": $web_port,
  "apiPort": $api_port,
  "databaseName": "$db_name",
  "standinStatePath": "$state_path",
  "pids": {
    "api": $api_pid,
    "web": $web_pid
  }
}
EOF

  if ! wait_http_ok "${web_url}/" 60 "web server"; then
    echo "Web server failed to start; see $run_dir/logs/web.log" >&2
    cmd_cleanup --run-dir "$run_dir"
    exit 1
  fi

  echo "RUN_DIR=$run_dir"
  echo "EVIDENCE_DIR=$evidence_dir"
  echo "MODE=$mode"
  echo "WEB_SOURCE=$web_source"
  echo "WEB_URL=$web_url"
  echo "API_URL=$api_url"
  echo "API_PID=$api_pid"
  echo "WEB_PID=$web_pid"
}

cmd_doctor() {
  local run_dir=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --run-dir) run_dir="$2"; shift 2 ;;
      *) die "Unknown doctor flag: $1" ;;
    esac
  done

  echo "=== Nook Verify Doctor ==="
  echo "repo_root: $REPO_ROOT"
  echo "git_head: $(git -C "$REPO_ROOT" rev-parse --short=12 HEAD)"
  echo "node: $(node -v 2>/dev/null || echo missing)"
  echo "vp: $("$REPO_ROOT/node_modules/.bin/vp" --version 2>/dev/null | head -n 1 || echo missing)"
  if command -v postgres >/dev/null 2>&1 || command -v pg_isready >/dev/null 2>&1; then
    echo "postgres_local: present ($(command -v pg_isready || command -v postgres))"
  else
    echo "postgres_local: missing (full-host mode unavailable without external DATABASE_URL)"
  fi
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    echo "docker: ready"
  else
    echo "docker: missing_or_stopped (full-docker mode unavailable)"
  fi
  if [[ -f "$REPO_ROOT/apps/web/node_modules/@fontsource-variable/inter/standard.css" ]]; then
    echo "web_dev_deps: ready (@fontsource-variable/inter installed)"
  else
    echo "web_dev_deps: stale (missing @fontsource-variable/inter; vp dev will fail until corepack pnpm install --frozen-lockfile runs; auto mode falls back to apps/web/dist + env.awk)"
  fi
  local py_pw=""
  if py_pw="$(find_playwright_python)"; then
    echo "playwright_python: $py_pw"
  else
    echo "playwright_python: missing"
  fi

  if [[ -z "$run_dir" ]]; then
    return 0
  fi

  local meta="$run_dir/run.json"
  [[ -f "$meta" ]] || die "Run metadata not found: $meta"

  node - "$meta" <<'EOF'
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const meta = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let ok = true;

function check(name, pass, detail) {
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: ${detail}`);
  if (!pass) ok = false;
}

const head = execFileSync("git", ["-C", meta.repoRoot, "rev-parse", "--short=12", "HEAD"], {
  encoding: "utf8",
}).trim();
check("revision_match", head === meta.commitSha, `launched=${meta.commitSha} current=${head}`);

for (const [role, pid] of Object.entries(meta.pids || {})) {
  let alive = false;
  try {
    process.kill(pid, 0);
    alive = true;
  } catch {}
  check(`pid_${role}`, alive, `pid=${pid}`);
}

for (const [role, port] of [["api", meta.apiPort], ["web", meta.webPort]]) {
  let listener = "";
  try {
    listener = execFileSync("lsof", ["-iTCP:" + port, "-sTCP:LISTEN", "-n", "-P", "-t"], {
      encoding: "utf8",
    }).trim().split(/\s+/).join(",");
  } catch {}
  check(`port_${role}`, Boolean(listener), `port=${port} listening_pids=${listener || "none"}`);
}

(async () => {
  try {
    const res = await fetch(`${meta.apiUrl}/api/health`);
    const body = await res.json();
    const expectedMode = meta.mode === "web-standin" ? body.mode === "web-standin" : !body.mode;
    check("api_health", res.ok && body.status === "ok" && expectedMode, JSON.stringify(body));
  } catch (err) {
    check("api_health", false, String(err));
  }

  try {
    const res = await fetch(`${meta.webUrl}/`);
    const html = await res.text();
    check("web_root", res.ok && html.includes("<div id=\"root\">"), `status=${res.status} bytes=${html.length}`);
  } catch (err) {
    check("web_root", false, String(err));
  }

  if (meta.mode === "web-standin") {
    console.log("WARN standin_mode: PostgreSQL migrations, Better Auth password/cookie crypto, Drizzle queries, WebSocket fan-out, and API permission middleware are UNVERIFIED in web-standin mode.");
  }
  if (meta.webSource === "dist") {
    console.log("WARN web_source_dist: serving disposable rendered copy of prebuilt apps/web/dist because apps/web/node_modules is missing @fontsource-variable/inter (run corepack pnpm install --frozen-lockfile to drive live vp dev from apps/web/src).");
  }

  process.exit(ok ? 0 : 1);
})();
EOF
}

cmd_drive() {
  local run_dir=""
  local feature=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --run-dir) run_dir="$2"; shift 2 ;;
      --feature) feature="$2"; shift 2 ;;
      *) die "Unknown drive flag: $1" ;;
    esac
  done
  [[ -n "$run_dir" ]] || die "--run-dir is required"
  [[ -n "$feature" ]] || die "--feature is required"
  local meta="$run_dir/run.json"
  [[ -f "$meta" ]] || die "Run metadata not found: $meta"

  local py_pw
  py_pw="$(find_playwright_python)" || die "No Python interpreter with playwright installed found"
  exec "$py_pw" "$SCRIPT_DIR/drive-browser.py" --run-json "$meta" --feature "$feature"
}

kill_pid_tree() {
  local pid="$1"
  [[ -n "$pid" && "$pid" =~ ^[0-9]+$ ]] || return 0
  if ! kill -0 "$pid" 2>/dev/null; then
    return 0
  fi
  local children
  children="$(pgrep -P "$pid" 2>/dev/null || true)"
  for child in $children; do
    kill_pid_tree "$child"
  done
  kill -TERM "$pid" 2>/dev/null || true
  local i
  for ((i = 0; i < 20; i += 1)); do
    if ! kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
    sleep 0.2
  done
  kill -KILL "$pid" 2>/dev/null || true
}

cmd_cleanup() {
  local run_dir=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --run-dir) run_dir="$2"; shift 2 ;;
      *) die "Unknown cleanup flag: $1" ;;
    esac
  done
  [[ -n "$run_dir" ]] || die "--run-dir is required"
  local meta="$run_dir/run.json"

  if [[ -f "$meta" ]]; then
    local mode compose_file db_name evidence_dir api_pid web_pid
    mode="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).mode || "")' "$meta")"
    compose_file="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).composeFile || "")' "$meta")"
    db_name="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).databaseName || "")' "$meta")"
    evidence_dir="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).evidenceDir || "")' "$meta")"
    api_pid="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).pids?.api || "")' "$meta")"
    web_pid="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).pids?.web || "")' "$meta")"

    if [[ "$mode" == "full-docker" && -n "$compose_file" ]]; then
      docker compose -f "$compose_file" down --volumes || true
    fi

    if [[ -n "$web_pid" ]]; then
      kill_pid_tree "$web_pid"
      echo "Stopped web PID $web_pid"
    fi
    if [[ -n "$api_pid" ]]; then
      kill_pid_tree "$api_pid"
      echo "Stopped api PID $api_pid"
    fi

    if [[ "$mode" == "full-host" && -n "$db_name" ]] && command -v dropdb >/dev/null 2>&1; then
      dropdb --if-exists -h 127.0.0.1 -p 5432 "$db_name" || true
      echo "Dropped disposable database $db_name"
    fi

    echo "Preserved evidence dir: $evidence_dir"
  fi

  if [[ "$run_dir" == /tmp/nook-verify-run-* ]]; then
    rm -rf "$run_dir"
    echo "Removed scratch run dir: $run_dir"
  else
    echo "Skipped deleting non-standard run dir: $run_dir"
  fi
}

subcommand="${1:-}"
shift || true
case "$subcommand" in
  launch) cmd_launch "$@" ;;
  doctor) cmd_doctor "$@" ;;
  drive) cmd_drive "$@" ;;
  cleanup) cmd_cleanup "$@" ;;
  *)
    cat >&2 <<'USAGE'
Usage:
  verify-nook.sh launch [--mode auto|full-docker|full-host|web-standin] [--run-id ID] [--web-port PORT] [--api-port PORT] [--database-url URL]
  verify-nook.sh doctor [--run-dir DIR]
  verify-nook.sh drive --run-dir DIR --feature <auth-and-onboarding|projects-and-views|tasks-and-board|time-tracking|search-and-command-menu>
  verify-nook.sh cleanup --run-dir DIR
USAGE
    exit 1
    ;;
esac
