---
name: verify
description: "Drive and verify Nook (Kaneo project management web app, Hono API, and CLI) end to end in an isolated instance with Playwright, HTTP checks, and evidence capture. Use when proving user-visible UI, API, or CLI behavior after changes, or checking regressions against the maintained feature map."
---

# Verify Nook

Nook is a self-hosted project manager (Linear-inspired React/TanStack Router web app in `apps/web`, Hono + Drizzle + Better Auth REST/WebSocket API in `apps/api`, PostgreSQL 16/18 storage, plus `packages/cli` and `packages/mcp`). Primary user surface is the web UI; secondary surfaces are the REST/WebSocket API and `kaneo` CLI (`packages/cli/dist/kaneo.mjs`).

## Surfaces & Isolation

- **Never drive a live or developer instance.** Do not target `https://nook.neight.site`, do not reuse an existing dev server on ports `5173`/`1337`, and do not point at a production or developer PostgreSQL database.
- **API port gotcha:** `apps/api/src/index.ts` defaults `startServer(createdApp)` to port `1337` and does not read `process.env.PORT`. For isolated host-native runs, launch via `.agents/skills/verify/scripts/api-launcher.ts`, which imports `createApp` and `startServer` and binds `NOOK_API_PORT`.
- **Two isolated directories per run:**
  - Disposable scratch/runtime state: `/tmp/nook-verify-run-<run_id>/` (`run.json`, `logs/api.log`, `logs/web.log`, `standin-state.json`). Deleted by Cleanup.
  - Preserved proof artifacts: `/tmp/nook-verify-evidence/<run_id>/<feature>/` (`report.json`, PNG screenshots, ARIA snapshots, state snapshots). Survives Cleanup.
- **Read `.agents/skills/verify/features/README.md` before driving.** Pick the matching feature recipe and cover all listed entry points rather than one convenient path.

## Launch

Start an isolated verification instance with the helper script:

```bash
bash .agents/skills/verify/scripts/verify-nook.sh launch --mode auto
```

`launch` prints `RUN_DIR`, `EVIDENCE_DIR`, `MODE`, `WEB_URL`, `API_URL`, and tracked PIDs (`API_PID`, `WEB_PID`), and waits until both `/api/health` and the web root (`<div id="root">`) answer HTTP 200.

Three explicit modes are supported (`--mode full-host`, `--mode full-docker`, `--mode web-standin`, or `--mode auto` which picks in that priority order):

1. **`full-host` (preferred when local PostgreSQL is reachable):**
   - Creates a disposable database `kaneo_verify_<run_id>` (or uses `--database-url <url>`), builds workspace packages if missing, boots real `apps/api` on a free port via `scripts/api-launcher.ts` (running Drizzle migrations and default role seeding at startup), and boots real `apps/web` via `./node_modules/.bin/vp dev --host 127.0.0.1 --port <web_port> --strictPort` with `VITE_API_URL` and `VITE_CLIENT_URL` bound to the isolated ports.
   - Ready when `GET <API_URL>/api/health` returns `{"status":"ok"}` (only served after `runStartupTasks()` finishes Drizzle migrations, column migrations, and default role seeding) and `GET <WEB_URL>/` returns HTML containing `<div id="root">`.
2. **`full-docker` (preferred when Docker Compose v2 is available without host PostgreSQL):**
   - Runs `docker compose -f tests/e2e/compose.yml up --build --wait --wait-timeout 180` (project `kaneo-browserstack-e2e`, tmpfs `postgres:18-alpine`, bundled `Dockerfile.kaneo` at `http://127.0.0.1:18173`).
   - Do not run two `full-docker` stacks concurrently; they share project name `kaneo-browserstack-e2e` and port `18173`.
3. **`web-standin` (minimal isolated fallback when neither PostgreSQL nor Docker is installed on the host):**
   - Boots `apps/web` (`--web-source auto`: prefers live `vp dev` when `apps/web/node_modules/@fontsource-variable/inter/standard.css` is installed; otherwise copies `apps/web/dist` into `$RUN_DIR/web-dist`, substitutes `KANEO_API_URL` and `KANEO_CLIENT_URL` via `apps/web/env.awk`, and serves it via `scripts/web-dist-server.mjs` without mutating `apps/web/dist`) against `.agents/skills/verify/scripts/api-standin.mjs`, a local HTTP boundary stand-in persisting to `/tmp/nook-verify-run-<run_id>/standin-state.json`.
   - `/api/health` returns `{"status":"ok","mode":"web-standin",...}` so Doctor and evidence reports explicitly record stand-in status.
   - **Unverified in `web-standin` mode:** PostgreSQL startup & Drizzle migrations, Better Auth password hashing & cookie signing, Drizzle SQL queries, WebSocket broadcast fan-out (`/api/ws/:projectId`), and `requireWorkspacePermission` enforcement. When `--web-source dist` is used, unbuilt edits in `apps/web/src` are also unverified until `corepack pnpm install --frozen-lockfile` (or `just build-web`) runs. Re-run in `full-host` or `full-docker` before claiming full-stack coverage.

Always tear down after every run (pass or fail) using Cleanup.

## Doctor

Run one read-only check before driving or whenever anything looks off:

```bash
# Host prerequisites only (no running instance required)
bash .agents/skills/verify/scripts/verify-nook.sh doctor

# Full check against a launched instance
bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"
```

Doctor checks and prints `PASS`/`FAIL` for:
- Host tools: `node`, local `./node_modules/.bin/vp`, local PostgreSQL (`pg_isready`/`postgres`), `docker`, and a Playwright-capable `python3` binary.
- `revision_match`: launched commit SHA matches current `git rev-parse --short=12 HEAD`.
- `pid_api` and `pid_web`: tracked PIDs in `$RUN_DIR/run.json` are alive.
- `port_api` and `port_web`: `lsof` confirms listeners on the exact isolated ports.
- `api_health`: `GET <API_URL>/api/health` returns `{"status":"ok"}` matching the expected launch mode.
- `web_root`: `GET <WEB_URL>/` returns HTTP 200 with `<div id="root">`.
- Prints `WARN standin_mode` whenever running in `web-standin`, listing every unverified real-backend boundary.

Exit code is `0` when all instance checks pass and non-zero otherwise. Do not drive an instance that fails Doctor.

## Drive

Drive mapped features through the real browser UI using Playwright Chromium:

```bash
bash .agents/skills/verify/scripts/verify-nook.sh drive \
  --run-dir "$RUN_DIR" \
  --feature auth-and-onboarding
```

Available `--feature` targets (matching `.agents/skills/verify/features/`):
- `auth-and-onboarding`
- `projects-and-views`
- `tasks-and-board`
- `time-tracking`
- `search-and-command-menu`

For full-stack browser suites in `full-docker` (including multi-context WebSocket realtime sync and subtask retry idempotency), run the repo's Playwright specs against `http://localhost:18173`:

```bash
pnpm test:e2e
```

For secondary CLI verification against a `full-host` or `full-docker` instance (requires an API key or device login):

```bash
node packages/cli/dist/kaneo.mjs doctor --api-url "$API_URL" --json
```

Stable UI handles verified from `apps/web/src/` and `i18n/en-US.json`:
- Auth: `/auth/sign-up`, `/auth/sign-in`, labels `"Name"`, `"Email"`, `input[name="password"]`, buttons `"Create account"`, `"Sign in"`.
- Onboarding: `/onboarding`, labels `"Workspace name"`, `"Project name"`, heading `"Who's it for?"`, heading `"<workspaceName> is ready"`, buttons `"Continue"`, `"Open <workspaceName>"`.
- Workspace navigation: sidebar buttons `"Projects"`, `"Inbox"`, `"My tasks"`, `"Home"`, `"Members"`, search trigger `/` (`"Search tasks, projects, comments..."`), workspace search route `/dashboard/workspace/:workspaceId/search`.
- Projects & views: `/dashboard/workspace/:workspaceId/projects`, button `"Create project"`, modal placeholder `"Project name"`, submit button `"Create Project"`, toolbar button `"Display"` with layout buttons `"Board"`, `"List"`, `"Calendar"` (and shortcuts `v b`, `v l`, `v c`).
- Tasks & timer: board column trigger `title="Add task"`, header `"New task"`, shortcut `c`, modal placeholder `"Task title"`, button `"Create Task"`, detail title placeholder `"Click to add a title"` (saved with `Enter` -> `PUT /api/task/title/:id`), timer buttons `"Start timer"`, `"Stop timer"`, `"Time tracking"`.

## Evidence

Every `drive` run writes proof artifacts to:

```text
/tmp/nook-verify-evidence/<run_id>/<feature>/
├── report.json                  # Run metadata, mode, commit SHA, step log, console/page errors
├── 01-*.png / 01-*.aria.txt     # Action & intermediate state screenshot + ARIA tree
├── ...                          # Final state & post-reload persistence screenshot + ARIA tree
└── standin-state-snapshot.json  # Side-effect state snapshot (present in web-standin mode)
```

Proof standards:
- Drive real user paths (UI forms, buttons, shortcuts, real reload); never mutate TanStack Query cache or internal stores directly.
- Capture both the action and the resulting persisted state (including a full `page.reload()` or a second user-facing view such as returning from task detail to the board).
- Verify side effects alongside UI pixels: check `PUT`/`POST` API responses (`200 OK`), read back persisted endpoints (`GET /api/time-entry/task/:taskId`), or inspect `standin-state-snapshot.json` / PostgreSQL rows.
- Require `pageErrors: []` in `report.json` and inspect screenshots/ARIA snapshots before claiming pass.
- If verified in `web-standin` mode, state the stand-in disclaimer explicitly in your report and list the unverified real-backend steps.

## Cleanup

Always tear down instances you launched, including after failed runs:

```bash
bash .agents/skills/verify/scripts/verify-nook.sh cleanup --run-dir "$RUN_DIR"
```

Cleanup behavior:
- Reads tracked PIDs from `$RUN_DIR/run.json` and terminates only those process trees (`SIGTERM`, wait, `SIGKILL`). Never kills by process name (`pkill`/`killall`).
- In `full-host` mode, drops only the disposable database recorded in `run.json`.
- In `full-docker` mode, runs `docker compose -f tests/e2e/compose.yml down --volumes`.
- Removes only `$RUN_DIR` (when matching `/tmp/nook-verify-run-*`).
- **Never deletes `/tmp/nook-verify-evidence/<run_id>`** — verify evidence files still exist after cleanup.

## Helpers

All helpers live under `.agents/skills/verify/scripts/` and are executable:

| Helper | Purpose | Invocation |
| --- | --- | --- |
| `scripts/verify-nook.sh` | Lifecycle wrapper (`launch`, `doctor`, `drive`, `cleanup`) | `bash .agents/skills/verify/scripts/verify-nook.sh <subcommand> [flags]` |
| `scripts/api-launcher.ts` | Boots real `apps/api` on an arbitrary `NOOK_API_PORT` (since `apps/api/src/index.ts` hardcodes `1337`) | `NOOK_API_PORT=14337 DATABASE_URL=... apps/api/node_modules/.bin/tsx .agents/skills/verify/scripts/api-launcher.ts` |
| `scripts/api-standin.mjs` | Isolated HTTP API boundary stand-in for `web-standin` mode when PostgreSQL & Docker are absent | `NOOK_API_PORT=14337 NOOK_WEB_ORIGIN=http://127.0.0.1:15173 NOOK_STANDIN_STATE=/tmp/state.json node .agents/skills/verify/scripts/api-standin.mjs` |
| `scripts/web-dist-server.mjs` | Static SPA server for a disposable `apps/web/env.awk`-rendered copy of `apps/web/dist` (`--web-source dist`) | `NOOK_WEB_PORT=15173 NOOK_WEB_DIST_DIR="$RUN_DIR/web-dist" node .agents/skills/verify/scripts/web-dist-server.mjs` |
| `scripts/drive-browser.py` | Playwright Chromium journey runner with ARIA snapshots, PNG screenshots, and JSON report | `<playwright-python> .agents/skills/verify/scripts/drive-browser.py --run-json "$RUN_DIR/run.json" --feature <name>` |
