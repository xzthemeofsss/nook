---
name: nook-release
description: >-
  Deploy, verify, or roll back the self-hosted Nook instance (nook.neight.site on PVE CT 136)
  directly from local builds via justfile without GitHub Actions. Use when the user asks to
  release, deploy, ship to prod, check prod status, or roll back Nook.
---

# Nook Local Release

Nook does **not** use GitHub Actions or GHCR. Production runs on **PVE CT 136** (`192.168.31.137`, `/opt/kaneo`, 2 vCPU / 2 GiB RAM) behind Caddy at `https://nook.neight.site`. Builds always run on the local Mac and overlay onto CT 136 via [justfile](../../../justfile) and [deploy/nook-deploy.sh](../../../deploy/nook-deploy.sh).

## Rules

1. **Confirm before deploying to production** unless the user explicitly asked to deploy in the current turn.
2. **Release from clean `main`** in `~/Projects/nook` (not from a feature worktree). Preserve any unrelated uncommitted work in `~/Projects/nook/desktop/`.
3. Never build Vite inside CT 136 (2 GiB RAM will OOM). Always use the `just` recipes below.
4. Never restart or reset `postgres` during routine deploys; `just release` recreates only `kaneo`.
5. `deploy/nook-deploy.sh` acquires a local deploy lock automatically, so concurrent releases wait in order instead of colliding.

## Worktree-to-Main Release Flow

When finishing a task in a T3 worktree:
1. Commit your verified changes on your worktree branch (`apps/`, `packages/`, `i18n/`, etc.).
2. Rebase onto the latest local `main` inside your own worktree (`git rebase main`) and resolve any conflicts + re-run tests there.
3. Fast-forward `main` in the main checkout: `git -C ~/Projects/nook merge --ff-only <your-branch>` (if another task merged first, re-run step 2 and retry).
4. Release from the main checkout: `cd ~/Projects/nook && just release`.
5. Running clients (browser and macOS Nook desktop app) automatically reload onto the new build via `/version.json` once idle.

## Commands

| Goal | Command |
| :--- | :--- |
| Standard release (auto-detects web vs API/packages via `deploy/*` git tags, runs typecheck, backs up DB on `drizzle/` changes) | `just release` |
| Force web-only or full-stack release | `just release-web` / `just release-full` |
| Temporary preview from a feature worktree (no `deploy/*` tag) | `just deploy-preview` |
| Roll back to previous deployed `nook:*` tag (or a named tag) | `just rollback` / `just rollback <tag>` |
| Roll back to upstream `ghcr.io/usekaneo/kaneo:latest` | `just rollback-upstream` |
| Manual PostgreSQL snapshot on CT 136 | `just backup-db` |
| Check live image, bundle hash, container status, health | `just status` / `just releases` |

## Verification

After any deploy or rollback, confirm all three:
1. `just status` shows `kaneo-kaneo-1` healthy and the expected `nook:<timestamp>-<sha>` image.
2. `curl -fsSI https://nook.neight.site/` returns `200` with `cache-control: no-cache`.
3. Live `/assets/index-*.js` from `https://nook.neight.site/` matches `apps/web/dist/index.html`.

If `pnpm-lock.yaml` or `Dockerfile.kaneo` changed, `just release` stops intentionally because runtime `node_modules` need a fresh base image rebuild rather than a dist overlay.
