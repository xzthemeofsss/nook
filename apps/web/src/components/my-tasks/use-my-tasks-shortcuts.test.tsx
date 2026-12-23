import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AssignedTask } from "@/fetchers/task/get-assigned-tasks";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import { useMyTasksShortcuts } from "./use-my-tasks-shortcuts";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));

const makeTask = (id: string, projectId: string): AssignedTask =>
  ({
    id,
    projectId,
    title: `Task ${id}`,
  }) as AssignedTask;

function Harness({ tasks }: { tasks: AssignedTask[] }) {
  const { focusedTaskId, setFocusedTaskId } = useMyTasksShortcuts({
    tasks,
    workspaceId: "ws-1",
  });

  return (
    <div>
      {tasks.map((task) => (
        <a
          key={task.id}
          href={`#${task.id}`}
          data-task-id={task.id}
          data-focused={focusedTaskId === task.id ? "true" : "false"}
          data-shortcut-surface=""
          onFocus={() => setFocusedTaskId(task.id)}
        >
          {task.title}
        </a>
      ))}
    </div>
  );
}

const press = (
  init: KeyboardEventInit,
  target: Element = document.activeElement ?? document.body,
) => fireEvent.keyDown(target, init);

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
  mocks.navigate.mockReset();
});

describe("useMyTasksShortcuts", () => {
  it("moves focus with j/k and ArrowDown/ArrowUp, opens with Enter, and clears with Escape", () => {
    const tasks = [
      makeTask("t-1", "p-1"),
      makeTask("t-2", "p-1"),
      makeTask("t-3", "p-2"),
    ];
    render(
      <ShortcutTestWrapper>
        <Harness tasks={tasks} />
      </ShortcutTestWrapper>,
    );

    const first = screen.getByText("Task t-1");
    const second = screen.getByText("Task t-2");
    const third = screen.getByText("Task t-3");

    press({ key: "j", code: "KeyJ" }, document.body);
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("data-focused", "true");

    press({ key: "ArrowDown", code: "ArrowDown" });
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("data-focused", "true");

    press({ key: "j", code: "KeyJ" });
    expect(third).toHaveFocus();

    press({ key: "k", code: "KeyK" });
    expect(second).toHaveFocus();

    press({ key: "ArrowUp", code: "ArrowUp" });
    expect(first).toHaveFocus();

    press({ key: "Enter", code: "Enter" });
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: { workspaceId: "ws-1", projectId: "p-1", taskId: "t-1" },
    });

    press({ key: "Escape", code: "Escape", isComposing: true });
    expect(first).toHaveAttribute("data-focused", "true");

    press({ key: "Escape", code: "Escape" });
    expect(first).toHaveAttribute("data-focused", "false");
    expect(first).not.toHaveFocus();
  });

  it("starts from the last item when pressing k with no focus", () => {
    const tasks = [makeTask("t-1", "p-1"), makeTask("t-2", "p-2")];
    render(
      <ShortcutTestWrapper>
        <Harness tasks={tasks} />
      </ShortcutTestWrapper>,
    );

    press({ key: "k", code: "KeyK" }, document.body);
    expect(screen.getByText("Task t-2")).toHaveFocus();
  });
});
