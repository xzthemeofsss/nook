# Nook verification map

This directory is the maintained source for verifying the user-facing behavior of Nook (`apps/web`, `apps/api`, and `packages/cli`). Read this index before driving the app, then follow the matching feature file as the recipe.

## Baseline preconditions

- Launch an isolated verification stack with `bash .agents/skills/verify/scripts/verify-nook.sh launch --mode auto` (preferring `full-host` or `full-docker` when PostgreSQL or Docker is available; falling back to `web-standin` only when both are absent).
- Run `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"` and require exit code `0`, matching git HEAD revision, owned PIDs/ports, and healthy `/api/health` + web root.
- Never drive a developer instance on default ports `5173`/`1337`, never connect to production (`https://nook.neight.site`), and never mutate a shared database.
- Each feature journey creates its own fresh synthetic user and workspace (`verify-<hex>@example.com`), so runs start from clean per-user state without pre-seeded credentials.

## Driving conventions

- Prefer accessible roles, labels, and placeholders from `i18n/en-US.json` over CSS classes or DOM coordinates.
- Treat every command and quoted accessible name as literal.
- Drive UI journeys with `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature <feature-id>`.
- For full-stack WebSocket realtime and subtask retry network-fault journeys in `full-docker`, also run `pnpm test:e2e`.
- Always run `bash .agents/skills/verify/scripts/verify-nook.sh cleanup --run-dir "$RUN_DIR"` after every run, including failed runs. Cleanup removes scratch runtime state and tracked processes while keeping `/tmp/nook-verify-evidence/<run_id>/`.

## Proof and skip reporting

- Capture both the user action and the resulting persisted state, never only a single final screen.
- UI proof includes PNG screenshots, ARIA snapshots (`*.aria.txt`), and `report.json` with zero `pageErrors`.
- Mutation proof requires a reload (`page.reload()`) or a read-only second view (for example, returning to the board after editing a task, or reading back `GET /api/time-entry/task/:taskId`).
- Record the feature ID, launch mode (`full-host`, `full-docker`, or `web-standin`), and entry points covered in the report.
- When running in `web-standin` mode because PostgreSQL and Docker are unavailable locally, explicitly list PostgreSQL migrations, Better Auth crypto, Drizzle queries, WebSockets, and API authorization middleware as unverified.
- Do not mark an unreachable or skipped entry point as verified through another path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior, followed by exactly four H2 sections in this order:

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify-nook` starts with `Preconditions:` and pairs each user action with an exact command or handle and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

## Features

- [Authentication and onboarding](./auth-and-onboarding.md) covers account creation, workspace and starter-project onboarding, reload persistence, cookie revocation, and password sign-in.
- [Projects and views](./projects-and-views.md) covers creating a project from the Projects view or keyboard shortcut and switching between Board, List, and Calendar layouts.
- [Tasks and board](./tasks-and-board.md) covers creating tasks from the board or shortcut `c`, editing titles in task details, subtasks, reload persistence, and realtime teammate updates.
- [Time tracking](./time-tracking.md) covers starting a task timer, verifying running state across reload, stopping the timer, and reading back persisted time entries.
- [Search and command menu](./search-and-command-menu.md) covers the `/` search command modal, full workspace `/search` page, in-project toolbar search, and `kaneo search` CLI parity.
