# Time tracking

Time tracking lets a user start a running timer on a task, keep it running across page reloads, stop it to record elapsed duration, and inspect the persisted entry in task history and via the API.

## Sub-features

- `timer-empty-history` opens the `"Time tracking"` section on a task with no entries and shows `"No time logged yet."`.
- `timer-start` clicks `"Start timer"` (`POST /api/time-entry`), switches the control to `"Stop timer"`, and displays a live `"Running <N>s"` indicator.
- `timer-reload` preserves the running timer state across a full page reload.
- `timer-stop` clicks `"Stop timer"` (`PUT /api/time-entry/:id`), returns to `"Start timer"`, and persists the completed entry in both the UI history and `GET /api/time-entry/task/:taskId`.

## How to get to it (user POV)

- Open any task card from a project board or list view to open its task detail page or dialog.
- Click `"Time tracking"` to expand logged entries, `"Start timer"` to begin timing, and `"Stop timer"` to finish.
- Alternatively, run `kaneo time start <TICKET>` / `kaneo time stop <TICKET>` / `kaneo time list <TICKET>` from `packages/cli` against a `full-host` or `full-docker` API.

## Driving it with verify-nook

Preconditions:

- Isolated Nook instance passes `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"`.
- Signed-in user has at least one task in an active project.

- **Run mapped driver.** Execute `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature time-tracking`.
- **Inspect empty state.** Open a task, confirm `"Start timer"` is enabled, click `"Time tracking"`, and verify `"No time logged yet."` is visible.
- **Start timer.** Click `"Start timer"` and verify `POST /api/time-entry` returns HTTP `200` with `endTime: null`. `"Stop timer"` becomes enabled and `"Running <N>s"` appears.
- **Verify reload persistence.** Reload the page (`page.reload()`), confirm `"Stop timer"` stays enabled, expand `"Time tracking"`, and verify `"Running <N>s"` is still visible.
- **Stop timer & verify side effect.** Click `"Stop timer"` and verify `PUT /api/time-entry/:id` returns HTTP `200` with a non-null `endTime` and `duration >= 0`. `"Start timer"` is enabled again.
- **Inspect proof.** Check `/tmp/nook-verify-evidence/<run_id>/time-tracking/report.json`, `01-timer-running.png`, `02-timer-stopped.png`, `.aria.txt` snapshots, and persisted entry state.

## Gotchas

- Clicking `"Start timer"` and `"Stop timer"` within the same second can legitimately record `duration: 0`; assert `duration >= 0` and non-null `endTime` rather than `duration > 0`.
- The `"Time tracking"` history panel collapses on reload; click `"Time tracking"` again after `page.reload()` before asserting the running or logged entry rows.
- `kaneo time` CLI commands require an authenticated `full-host` or `full-docker` API and are not exercised by `web-standin`.
