# Search and command menu

Search and command menu let a user find tasks across projects in the active workspace from the `/` quick-search dialog, the dedicated workspace `/search` page, the in-project toolbar filter, or the `kaneo search` CLI.

## Sub-features

- `search-modal` opens `SearchCommandMenu` with `/` (or sidebar `"Search"` button), queries `GET /api/search`, and navigates to a selected result.
- `search-page` opens `/dashboard/workspace/:workspaceId/search`, debounces queries (`300ms`), shows result counts or `"No results found"`, and opens clicked tasks.
- `search-in-project` filters visible tasks on the current board/list via the toolbar `"Search tasks"` button or `Mod+F`.
- `search-cli` queries workspace tasks/projects via `node packages/cli/dist/kaneo.mjs search <query> --json` against a `full-host` or `full-docker` instance.

## How to get to it (user POV)

- Press `/` anywhere outside an editable field (or click the sidebar `"Search"` icon button) to open the search dialog.
- Navigate to `/dashboard/workspace/:workspaceId/search` for the full workspace search page with quick-search chips (`High priority`, `Bug`, `Feature`, `In progress`, `Completed`).
- Inside a project board or list, click the toolbar `"Search tasks"` icon button or press `Mod+F`.
- Press `Mod+K` to open the general Command Palette (`"Search for apps and commands..."`).

## Driving it with verify-nook

Preconditions:

- Isolated Nook instance passes `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"`.
- Active workspace has a project containing starter tasks (`"Drag this card to the next column"`, `"Open this task and add a subtask"`).

- **Run mapped driver.** Execute `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature search-and-command-menu`.
- **Search via `/` modal.** Press `/`, wait for placeholder `"Search tasks, projects, comments..."`, fill `"Drag"`, and verify `"Drag this card to the next column"` appears in the results list. Press `Escape` to close.
- **Search via `/search` page.** Navigate to `/dashboard/workspace/:workspaceId/search`, fill the input with placeholder `"Search tasks by title or short ID (e.g. DEP-23)..."` with `"subtask"`, and verify `"Open this task and add a subtask"` appears after the 300ms debounce.
- **Inspect proof.** Review `/tmp/nook-verify-evidence/<run_id>/search-and-command-menu/report.json`, `01-search-modal-results.png`, `02-search-page-results.png`, and matching `.aria.txt` snapshots.

## Gotchas

- `SearchCommandMenu` (`/` modal) enforces a minimum query length of 3 characters (`query.trim().length >= 3`); queries shorter than 3 characters show `"Type at least 3 characters to search"` and do not call `/api/search`.
- The `/search` page debounces typing by `300ms`; wait for the result element or response rather than asserting immediately after filling.
- `/` opens search, whereas `Mod+K` opens the command palette (`"Search for apps and commands..."`) — do not confuse their placeholders.
- In `web-standin` mode, `/api/search` performs simple substring matching over stand-in JSON tasks rather than PostgreSQL full-text/ILIKE queries.
