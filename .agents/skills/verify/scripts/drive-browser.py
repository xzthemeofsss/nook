#!/usr/bin/env python3
"""
Playwright Chromium driver for Nook's verification feature map.

Drives real user journeys through apps/web, captures ARIA snapshots, PNG
screenshots, console/page errors, and HTTP/state-file side-effect evidence
into the run's preserved evidence directory.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.request
import uuid
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, expect, sync_playwright


def save_aria_snapshot(page: Page, target: Path) -> str:
    snapshot = page.locator("body").aria_snapshot()
    target.write_text(snapshot + "\n", encoding="utf-8")
    return snapshot


def capture_step(
    page: Page,
    out_dir: Path,
    stem: str,
    steps: list[dict[str, Any]],
    note: str,
) -> None:
    png_path = out_dir / f"{stem}.png"
    aria_path = out_dir / f"{stem}.aria.txt"
    page.wait_for_timeout(350)
    page.screenshot(path=str(png_path), full_page=False)
    save_aria_snapshot(page, aria_path)
    steps.append(
        {
            "step": stem,
            "note": note,
            "url": page.url,
            "title": page.title(),
            "screenshot": str(png_path),
            "ariaSnapshot": str(aria_path),
        }
    )


def sign_up_and_onboard(
    page: Page,
    web_url: str,
    out_dir: Path | None,
    steps: list[dict[str, Any]],
    capture_all: bool,
) -> dict[str, str]:
    suffix = uuid.uuid4().hex[:8]
    email = f"verify-{suffix}@example.com"
    password = f"Verify-Pass-{suffix}!"
    workspace_name = f"Verify Space {suffix}"

    page.goto(f"{web_url}/auth/sign-up", wait_until="networkidle")
    expect(page.get_by_label("Name", exact=True)).to_be_visible(timeout=20_000)
    if capture_all and out_dir:
        capture_step(page, out_dir, "01-sign-up-form", steps, "Loaded /auth/sign-up")

    page.get_by_label("Name", exact=True).fill("Verify User")
    page.get_by_label("Email", exact=True).fill(email)
    page.locator('input[name="password"]').fill(password)
    page.get_by_role("button", name="Create account", exact=True).click()

    expect(page).to_have_url(re.compile(r"/onboarding$"), timeout=20_000)
    page.get_by_label("Workspace name", exact=True).fill(workspace_name)
    page.get_by_role("button", name="Continue", exact=True).click()

    expect(page.get_by_role("heading", name="Who's it for?", exact=True)).to_be_visible(
        timeout=15_000
    )
    page.get_by_role("button", name="Continue", exact=True).click()

    expect(page.get_by_label("Project name", exact=True)).to_have_value(
        "My first project", timeout=15_000
    )
    page.get_by_role("button", name="Continue", exact=True).click()

    expect(
        page.get_by_role("heading", name=f"{workspace_name} is ready", exact=True)
    ).to_be_visible(timeout=20_000)
    if capture_all and out_dir:
        capture_step(
            page, out_dir, "02-onboarding-ready", steps, "Completed onboarding steps"
        )

    page.get_by_role("button", name=f"Open {workspace_name}", exact=True).click()
    expect(page).to_have_url(
        re.compile(r"/dashboard/workspace/[^/]+/project/[^/]+/board$"), timeout=20_000
    )
    expect(
        page.get_by_text("Drag this card to the next column", exact=True)
    ).to_be_visible(timeout=20_000)

    return {
        "email": email,
        "password": password,
        "workspaceName": workspace_name,
        "boardUrl": page.url,
    }


def drive_auth_and_onboarding(
    page: Page, meta: dict[str, Any], out_dir: Path, steps: list[dict[str, Any]]
) -> dict[str, Any]:
    info = sign_up_and_onboard(page, meta["webUrl"], out_dir, steps, capture_all=True)
    capture_step(page, out_dir, "03-board-after-onboarding", steps, "Opened starter project board")

    # Reload persistence
    page.reload(wait_until="networkidle")
    expect(page).to_have_url(info["boardUrl"], timeout=15_000)
    expect(page.get_by_text(info["workspaceName"], exact=True).first).to_be_visible(
        timeout=15_000
    )
    capture_step(page, out_dir, "04-board-after-reload", steps, "Reload preserved workspace and board")

    # Revoke cookies & sign back in
    page.goto("about:blank")
    page.context.clear_cookies()
    page.goto(info["boardUrl"], wait_until="commit")
    expect(page).to_have_url(re.compile(r"/auth/sign-in"), timeout=15_000)
    page.get_by_label("Email", exact=True).fill(info["email"])
    page.locator('input[name="password"]').fill(info["password"])
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page).to_have_url(info["boardUrl"], timeout=20_000)
    expect(page.get_by_text(info["workspaceName"], exact=True).first).to_be_visible(
        timeout=15_000
    )
    capture_step(page, out_dir, "05-board-after-sign-in", steps, "Signed back in to protected board URL")

    return {
        "feature": "auth-and-onboarding",
        "entryPoints": ["/auth/sign-up", "/onboarding", "/auth/sign-in"],
        "workspaceName": info["workspaceName"],
        "boardUrl": info["boardUrl"],
    }


def drive_projects_and_views(
    page: Page, meta: dict[str, Any], out_dir: Path, steps: list[dict[str, Any]]
) -> dict[str, Any]:
    info = sign_up_and_onboard(page, meta["webUrl"], out_dir, steps, capture_all=False)
    ws_id = info["boardUrl"].split("/workspace/")[1].split("/")[0]
    page.goto(f"{meta['webUrl']}/dashboard/workspace/{ws_id}/projects", wait_until="networkidle")
    expect(page.get_by_role("button", name="Create project", exact=True).first).to_be_visible(
        timeout=15_000
    )
    capture_step(page, out_dir, "01-projects-list", steps, "Opened workspace projects page")

    page.get_by_role("button", name="Create project", exact=True).first.click()
    page.get_by_placeholder("Project name", exact=True).fill("Roadmap Q4")
    page.get_by_role("button", name="Create Project", exact=True).click()
    expect(page).to_have_url(re.compile(r"/project/[^/]+/board$"), timeout=20_000)
    expect(page.get_by_title("Add task", exact=True).first).to_be_visible(timeout=15_000)
    capture_step(page, out_dir, "02-project-board-view", steps, "Created Roadmap Q4 and opened board view")

    # Switch to List view via Display menu (updates user preference store; URL stays /board)
    page.get_by_role("button", name="Display", exact=True).click()
    list_btn = page.get_by_role("button", name="List", exact=True)
    list_btn.click()
    expect(list_btn).to_have_attribute("aria-pressed", "true", timeout=15_000)
    expect(page).to_have_title(re.compile(r"Roadmap Q4 / List"), timeout=15_000)
    expect(page.get_by_text("Show on rows", exact=True)).to_be_visible(timeout=10_000)
    capture_step(page, out_dir, "03-project-list-view", steps, "Switched to List layout")

    # Switch to Calendar view via keyboard shortcut v c
    page.keyboard.press("Escape")
    page.keyboard.press("v")
    page.keyboard.press("c")
    expect(page).to_have_url(re.compile(r"/calendar$"), timeout=15_000)
    capture_step(page, out_dir, "04-project-calendar-view", steps, "Switched to Calendar view via v c")

    return {
        "feature": "projects-and-views",
        "entryPoints": [
            "/dashboard/workspace/:workspaceId/projects",
            "Display -> List",
            "shortcut v c -> Calendar",
        ],
        "projectName": "Roadmap Q4",
    }


def drive_tasks_and_board(
    page: Page, meta: dict[str, Any], out_dir: Path, steps: list[dict[str, Any]]
) -> dict[str, Any]:
    info = sign_up_and_onboard(page, meta["webUrl"], out_dir, steps, capture_all=False)
    # Wait for workspace capabilities so task creation triggers and shortcut 'c' are active
    expect(page.get_by_title("Add task", exact=True).first).to_be_visible(timeout=15_000)
    capture_step(page, out_dir, "01-board-initial", steps, "Starter board ready")

    # Create a task using keyboard shortcut 'c'
    task_title = "Ship verification skill"
    updated_title = "Verification skill verified"
    page.keyboard.press("c")
    expect(page.get_by_placeholder("Task title", exact=True)).to_be_visible(timeout=15_000)
    page.get_by_placeholder("Task title", exact=True).fill(task_title)
    page.get_by_role("button", name="Create Task", exact=True).click()
    expect(page.get_by_placeholder("Task title", exact=True)).to_be_hidden(timeout=15_000)
    expect(page.get_by_text(task_title, exact=True)).to_be_visible(timeout=15_000)
    capture_step(page, out_dir, "02-task-created-on-board", steps, f"Created task '{task_title}' via shortcut c")

    # Open task detail and edit title
    page.get_by_text(task_title, exact=True).click()
    title_input = page.get_by_placeholder("Click to add a title", exact=True)
    expect(title_input).to_have_value(task_title, timeout=15_000)
    expect(title_input).to_be_editable(timeout=15_000)
    title_input.fill(updated_title)
    with page.expect_response(
        lambda r: "/api/task/title/" in r.url and r.request.method == "PUT" and r.ok,
        timeout=15_000,
    ):
        title_input.press("Enter")
    capture_step(page, out_dir, "03-task-detail-edited", steps, f"Renamed task to '{updated_title}'")

    # Reload to confirm persistence on task detail, then confirm on board
    page.reload(wait_until="networkidle")
    expect(page.get_by_placeholder("Click to add a title", exact=True)).to_have_value(
        updated_title, timeout=15_000
    )
    page.goto(info["boardUrl"], wait_until="networkidle")
    expect(page.get_by_text(updated_title, exact=True)).to_be_visible(timeout=15_000)
    expect(page.get_by_text(task_title, exact=True)).to_have_count(0)
    capture_step(page, out_dir, "04-board-after-reload", steps, "Board shows persisted renamed task after reload")

    return {
        "feature": "tasks-and-board",
        "entryPoints": ["shortcut c (Create Task)", "task card -> detail rename", "board reload"],
        "createdTitle": task_title,
        "updatedTitle": updated_title,
        "boardUrl": info["boardUrl"],
    }


def drive_time_tracking(
    page: Page, meta: dict[str, Any], out_dir: Path, steps: list[dict[str, Any]]
) -> dict[str, Any]:
    sign_up_and_onboard(page, meta["webUrl"], out_dir, steps, capture_all=False)
    page.get_by_text("Drag this card to the next column", exact=True).click()

    start_btn = page.get_by_role("button", name="Start timer", exact=True)
    stop_btn = page.get_by_role("button", name="Stop timer", exact=True)
    history_btn = page.get_by_role("button", name="Time tracking", exact=True)

    expect(start_btn).to_be_enabled(timeout=15_000)
    history_btn.click()
    expect(page.get_by_text("No time logged yet.", exact=True)).to_be_visible(timeout=10_000)

    with page.expect_response(
        lambda r: re.search(r"/api/time-entry/?$", r.url) is not None
        and r.request.method == "POST"
        and r.ok,
        timeout=15_000,
    ) as created_info:
        start_btn.click()
    entry = created_info.value.json()
    expect(stop_btn).to_be_enabled(timeout=10_000)
    expect(page.get_by_text(re.compile(r"^Running \d+s$"))).to_be_visible(timeout=10_000)
    capture_step(page, out_dir, "01-timer-running", steps, "Started task timer")

    page.reload(wait_until="networkidle")
    expect(stop_btn).to_be_enabled(timeout=15_000)
    history_btn.click()
    expect(page.get_by_text(re.compile(r"^Running \d+s$"))).to_be_visible(timeout=10_000)

    with page.expect_response(
        lambda r: f"/api/time-entry/{entry['id']}" in r.url
        and r.request.method == "PUT"
        and r.ok,
        timeout=15_000,
    ):
        stop_btn.click()
    expect(start_btn).to_be_enabled(timeout=10_000)
    capture_step(page, out_dir, "02-timer-stopped", steps, "Stopped timer and confirmed persistence")

    return {
        "feature": "time-tracking",
        "entryPoints": ["Task detail -> Start timer / Stop timer / Time tracking history"],
        "timeEntryId": entry["id"],
        "taskId": entry["taskId"],
    }


def drive_search_and_command_menu(
    page: Page, meta: dict[str, Any], out_dir: Path, steps: list[dict[str, Any]]
) -> dict[str, Any]:
    info = sign_up_and_onboard(page, meta["webUrl"], out_dir, steps, capture_all=False)
    ws_id = info["boardUrl"].split("/workspace/")[1].split("/")[0]

    # Open command search modal via '/'
    page.keyboard.press("/")
    search_input = page.get_by_placeholder("Search tasks, projects, comments...", exact=True)
    expect(search_input).to_be_visible(timeout=15_000)
    search_input.fill("Drag")
    expect(page.get_by_text("Drag this card to the next column", exact=True).last).to_be_visible(
        timeout=15_000
    )
    capture_step(page, out_dir, "01-search-modal-results", steps, "Matched starter task via / search modal")
    page.keyboard.press("Escape")

    # Full workspace search page
    page.goto(f"{meta['webUrl']}/dashboard/workspace/{ws_id}/search", wait_until="networkidle")
    page_input = page.get_by_placeholder(
        "Search tasks by title or short ID (e.g. DEP-23)...", exact=True
    )
    expect(page_input).to_be_visible(timeout=15_000)
    page_input.fill("subtask")
    expect(page.get_by_text("Open this task and add a subtask", exact=True)).to_be_visible(
        timeout=15_000
    )
    capture_step(page, out_dir, "02-search-page-results", steps, "Matched starter task on /search page")

    return {
        "feature": "search-and-command-menu",
        "entryPoints": ["shortcut / (SearchCommandMenu)", "/dashboard/workspace/:workspaceId/search"],
    }


DRIVERS = {
    "auth-and-onboarding": drive_auth_and_onboarding,
    "projects-and-views": drive_projects_and_views,
    "tasks-and-board": drive_tasks_and_board,
    "time-tracking": drive_time_tracking,
    "search-and-command-menu": drive_search_and_command_menu,
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--run-json", required=True)
    parser.add_argument("--feature", required=True, choices=sorted(DRIVERS.keys()))
    args = parser.parse_args()

    meta = json.loads(Path(args.run_json).read_text(encoding="utf-8"))
    out_dir = Path(meta["evidenceDir"]) / args.feature
    out_dir.mkdir(parents=True, exist_ok=True)

    console_errors: list[str] = []
    page_errors: list[str] = []
    network_failures: list[dict[str, Any]] = []
    steps: list[dict[str, Any]] = []
    started_at = time.time()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            locale="en-US",
            timezone_id="UTC",
            viewport={"width": 1440, "height": 960},
        )
        page = context.new_page()
        page.on(
            "console",
            lambda msg: console_errors.append(msg.text)
            if msg.type == "error"
            else None,
        )
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on(
            "requestfailed",
            lambda req: network_failures.append(
                {"url": req.url, "method": req.method, "failure": req.failure}
            ),
        )
        page.on(
            "response",
            lambda resp: network_failures.append(
                {"url": resp.url, "method": resp.request.method, "status": resp.status}
            )
            if resp.status >= 400
            else None,
        )

        try:
            result = DRIVERS[args.feature](page, meta, out_dir, steps)
        except Exception as exc:
            try:
                page.screenshot(path=str(out_dir / "failure.png"), full_page=True)
                save_aria_snapshot(page, out_dir / "failure.aria.txt")
            except Exception:
                pass
            (out_dir / "failure-diagnostics.json").write_text(
                json.dumps(
                    {
                        "error": str(exc),
                        "url": page.url,
                        "title": page.title(),
                        "consoleErrors": console_errors,
                        "pageErrors": page_errors,
                        "networkFailures": network_failures[-30:],
                        "stepsCompleted": steps,
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
            raise
        finally:
            context.close()
            browser.close()

    # Capture API health & standin state side-effect snapshot if present
    with urllib.request.urlopen(f"{meta['apiUrl']}/api/health", timeout=5) as resp:
        health = json.loads(resp.read().decode("utf-8"))

    side_effect_snapshot = None
    standin_state_path = meta.get("standinStatePath")
    if standin_state_path and os.path.exists(standin_state_path):
        state_copy = out_dir / "standin-state-snapshot.json"
        state_copy.write_text(
            Path(standin_state_path).read_text(encoding="utf-8"), encoding="utf-8"
        )
        side_effect_snapshot = str(state_copy)

    report = {
        "ok": len(page_errors) == 0,
        "runId": meta["runId"],
        "mode": meta["mode"],
        "commitSha": meta["commitSha"],
        "webUrl": meta["webUrl"],
        "apiUrl": meta["apiUrl"],
        "health": health,
        "durationSeconds": round(time.time() - started_at, 2),
        "result": result,
        "steps": steps,
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
        "sideEffectSnapshot": side_effect_snapshot,
    }
    report_path = out_dir / "report.json"
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"reportPath": str(report_path), "ok": report["ok"], "steps": len(steps)}))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
