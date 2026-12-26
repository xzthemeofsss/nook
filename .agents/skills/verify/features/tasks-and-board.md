# Tasks and board

Tasks and board let a user create tasks on a project board, open a task's detail view, rename or update task fields with server persistence, add subtasks, and see teammate edits live over WebSockets.

## Sub-features

- `task-create-shortcut` opens the Create Task modal with `c` (or column `Add task` / header `New task`), saves to a column, and renders the card on the board.
- `task-edit-title` opens a task detail view, edits the title (`Click to add a title` + `Enter`), sends `PUT /api/task/title/:id`, and persists across reload.
- `task-subtask` creates child subtasks (`Add Sub-tasks`) with idempotent retry handling on transient network errors.
- `task-realtime-sync` broadcasts `TASK_UPDATED` over `/api/ws/:projectId` so another signed-in workspace member sees edits without reloading (requires `full-host` or `full-docker`).

## How to get to it (user POV)

- Press `c` on a project board while focus is outside an input, click the header `"New task"` button, or click a column's `title="Add task"` button.
- Click any task card on `/dashboard/workspace/:workspaceId/project/:projectId/board` to open its task detail view.
- In task detail, click `"Add Sub-tasks"` (or press `Mod+Shift+O`) to create a subtask.

## Driving it with verify-nook

Preconditions:

- Isolated Nook instance passes `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"`.
- Signed-in user has a project board open (driver provisions a fresh user, workspace, and starter project automatically).

- **Run mapped driver.** Execute `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature tasks-and-board`.
- **Create task via shortcut.** Press `c`, wait for placeholder `"Task title"`, fill `"Ship verification skill"`, and click `"Create Task"`. Modal closes and the board displays `"Ship verification skill"`.
- **Edit task title.** Click `"Ship verification skill"` to open task details, wait for placeholder `"Click to add a title"` to contain `"Ship verification skill"` and become editable, fill `"Verification skill verified"`, and press `Enter`. `PUT /api/task/title/:id` returns HTTP `200`.
- **Confirm persistence from two views.** Reload task detail and verify the input holds `"Verification skill verified"`, then navigate back to the board URL and confirm `"Verification skill verified"` is visible while `"Ship verification skill"` has count `0`.
- **Verify realtime teammate sync (full-stack only).** In `full-docker`, run `pnpm test:e2e` (`tests/e2e/tasks.spec.ts`), which invites a second browser context, waits for the `/api/ws/:projectId` ping keepalive, edits a task in context A, and asserts both the `TASK_UPDATED` WebSocket frame and updated DOM in context B without reload.
- **Inspect proof.** Review `/tmp/nook-verify-evidence/<run_id>/tasks-and-board/report.json`, `01-board-initial.png` through `04-board-after-reload.png`, `.aria.txt` snapshots, and `standin-state-snapshot.json` (when in `web-standin` mode).

## Gotchas

- Task data and edit permissions load independently when opening task detail; wait for `"Click to add a title"` to be both populated and editable before filling and pressing `Enter`.
- While the Create Task modal is still closing, its `"Task title"` input matches the new title text; assert the input is hidden before asserting the board card is visible.
- `web-standin` does not run WebSockets (`/api/ws/:projectId`), so `task-realtime-sync` is unverified in `web-standin` and requires `full-host` or `full-docker`.
- Custom fields returning an unexpected payload must not break board loading or shortcut `c` (covered in `tests/e2e/tasks.spec.ts`).
