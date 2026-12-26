# Projects and views

Projects and views let a workspace member create a new project with a generated ticket key, open its board, and switch between Board, List, and Calendar representations.

## Sub-features

- `project-create-modal` creates a project from the Projects page (`Create project`) or keyboard shortcut `n p` and opens its board.
- `view-board-to-list` toggles the board route between Kanban cards (`Board`) and grouped rows (`List`) via the `Display` toolbar menu or `v l` / `Mod+B` (stored in user preferences while keeping the `/board` path unless `?layout=list` is deep-linked).
- `view-calendar` switches to the project calendar route (`/calendar`) via the `Display` layout switcher or keyboard shortcut `v c`.

## How to get to it (user POV)

- Click `"Projects"` in the left sidebar (`NavMain`) or press `g p` to open `/dashboard/workspace/:workspaceId/projects`, then click `"Create project"`.
- Press `n p` from the Projects view to open the Create Project modal directly.
- Inside a project, click the `"Display"` toolbar icon button (or press `Shift+V`) and pick `"Board"`, `"List"`, or `"Calendar"` in the `"Layout"` button group, or press `v b`, `v l`, `v c`.

## Driving it with verify-nook

Preconditions:

- Isolated Nook instance passes `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"`.
- Signed-in user belongs to an active workspace with project-create permission.

- **Run mapped driver.** Execute `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature projects-and-views`.
- **Open Projects list.** Navigate to `/dashboard/workspace/:workspaceId/projects`. Button `"Create project"` is visible.
- **Create project.** Click `"Create project"`, fill placeholder `"Project name"` with `"Roadmap Q4"`, and click `"Create Project"`. Browser navigates to `/dashboard/workspace/:workspaceId/project/:projectId/board` and shows column trigger `title="Add task"`.
- **Switch to List view.** Click button `"Display"`, then click button `"List"` in the layout group. `"List"` becomes `aria-pressed="true"`, the page title updates to `"Roadmap Q4 / List"`, `"Show on rows"` appears in the Display dialog, and columns render as expandable row groups (`button "To Do 0"`).
- **Switch to Calendar view.** Press `Escape` to close the display popover, then press `v` followed by `c`. URL updates to `/dashboard/workspace/:workspaceId/project/:projectId/calendar`.
- **Inspect proof.** Check `/tmp/nook-verify-evidence/<run_id>/projects-and-views/report.json` and `01-projects-list.png` through `04-project-calendar-view.png` plus `.aria.txt` snapshots.

## Gotchas

- After the Linear-inspired sidebar redesign, the sidebar item is a button labeled `"Projects"` (not a link labeled `"All projects"` as in older E2E specs).
- The project modal's submit button is capitalized `"Create Project"`, while the page header button is `"Create project"`.
- Chord shortcuts (`v c`, `v l`, `n p`, `g p`) do not fire while focus is inside an input, textarea, or open popover; press `Escape` before sending a view chord.
- Closing a popover with `Escape` is required before `v c` when `"Display"` is open.
- Toggling between `Board` and `List` via `Display` updates `useUserPreferencesStore` rather than adding `?layout=list` to the URL (`?layout=list` is only an optional deep-link override); assert `aria-pressed="true"` on `"List"`, page title `"... / List"`, or `"Show on rows"` instead of URL query params.
