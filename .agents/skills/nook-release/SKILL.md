---
name: nook-release
description: >-
  Deploy, verify, or roll back the self-hosted Nook instance (nook.neight.site on PVE CT 136)
  via GitHub Actions self-hosted runner (CT 137) on push to main, or locally via justfile. Use
  when the user asks to release, deploy, ship to prod, check prod status, or roll back Nook.
---

# Nook Release

Production runs natively on **PVE CT 136** (`192.168.31.137`, `/opt/nook`, 2 vCPU / 2 GiB RAM):

- **API**: Node 24 managed by `nook-api.service` (`systemd`, listening on `127.0.0.1:1337`, running `/opt/nook/runtime/apps/api/dist/index.js` as user `nook`).
- **Web**: Static assets served directly by native **Caddy** from `/opt/nook/web/current` (`https://nook.neight.site`). Caddy proxies `/api/*` and `/.well-known/oauth-*` to `127.0.0.1:1337`, and `/nook-uploads/*` to MinIO (`192.168.31.142:9000`).
- **Database**: Shared **PostgreSQL 16** on **PVE CT 111** (`192.168.31.241:5432`, dedicated role and database `nook`).

Deploys run automatically via GitHub Actions ([deploy-nook.yml](../../../.github/workflows/deploy-nook.yml)) whenever commits land on `origin/main`: `build` runs on GitHub-hosted `ubuntu-latest` (typecheck + API/Web bundle -> artifact), and `deploy` runs on **PVE CT 137** (`nook-runner`, `192.168.31.138`, labels `self-hosted,linux,x64,nook`) to push the prebuilt artifact over LAN to CT 136 without building on PVE. You can also deploy manually from the local Mac via [justfile](../../../justfile) and [deploy/nook-deploy.sh](../../../deploy/nook-deploy.sh).

## Rules

1. **Confirm before deploying to production** unless the user explicitly asked to deploy in the current turn.
2. **Release from clean `main`** in `~/Projects/nook` (not from a feature worktree). Preserve any unrelated uncommitted work in `~/Projects/nook/desktop/`.
3. Never build Vite inside CT 136 (2 GiB RAM will OOM). Always use the `just` recipes below.
4. Never restart or touch other databases on CT 111 (`freshrss`, `jude`, `miniflux`, `n8n`, `windmill`).
5. `deploy/nook-deploy.sh` acquires a local deploy lock automatically, so concurrent releases wait in order instead of colliding.
6. Web-only releases flip `/opt/nook/web/current` atomically without restarting `nook-api.service` (zero downtime). Full-stack releases automatically sync production `node_modules` in `/opt/nook/runtime` whenever `pnpm-lock.yaml`, `package.json`, or `patches/` change.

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
| Standard release (auto-detects web vs API/packages/deps via `deploy/*` git tags, runs typecheck, backs up DB on `drizzle/` changes) | `just release` |
| Force web-only release (zero downtime, no API restart) | `just release-web` |
| Force full-stack release (syncs prod deps if needed, updates API + web, restarts `nook-api`) | `just release-full` |
| Force reinstall of production `node_modules` on CT 136 | `just release-full --reinstall-deps` |
| Temporary web preview from a feature worktree (no `deploy/*` tag) | `just deploy-preview` |
| Roll back to previous deployed release (or a named tag) | `just rollback` / `just rollback <tag>` |
| Manual PostgreSQL 16 snapshot from CT 111 into `/opt/nook/backups/` on CT 136 | `just backup-db` |
| Check live services, active web/API releases, CT 111 PG, bundle hash, health | `just status` / `just releases` |
| Tail `nook-api.service` logs | `just logs` |

## Verification

After any deploy or rollback, confirm all three:
1. `just status` shows `nook-api: active`, `caddy: active`, CT 111 PostgreSQL accepting connections, and the expected web/API release tags.
2. `curl -fsSI https://nook.neight.site/` returns `200` with `cache-control: no-cache`.
3. Live `/assets/index-*.js` from `https://nook.neight.site/` matches `apps/web/dist/index.html`.
