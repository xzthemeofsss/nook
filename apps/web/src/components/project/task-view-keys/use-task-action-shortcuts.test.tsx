import { act, cleanup, fireEvent, render } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { useBulkRequestStore } from "@/components/bulk-selection/bulk-request-store";
import { shortcutRegistry } from "@/lib/shortcuts/registry";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import useBulkSelectionStore from "@/store/bulk-selection";
import type { ProjectWithTasks } from "@/types/project";
import { useTaskActionShortcuts } from "./use-task-action-shortcuts";

const mocks = vi.hoisted(() => ({
  project: undefined as ProjectWithTasks | undefined,
  bulkAssign: vi.fn(),
  bulkDueDate: vi.fn(),
  bulkPriority: vi.fn(),
  bulkArchive: vi.fn(),
  duplicateTask: vi.fn(),
  writeText: vi.fn(),
  message: vi.fn(),
  error: vi.fn(),
  canCreateTasks: vi.fn(),
  canUpdateTasks: vi.fn(),
  canAssignTasks: vi.fn(),
  onRenameTask: vi.fn(),
  onCreateSubtask: vi.fn(),
}));

vi.mock("@/hooks/queries/task/use-cached-project", () => ({
  useCachedProject: () => mocks.project,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ getQueryData: () => [] }),
}));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: { id: "user-1" } }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace-1", slug: "acme" } }),
}));
vi.mock("@/hooks/mutations/task/use-bulk-operations", () => ({
  useBulkOperations: () => ({
    bulkAssign: mocks.bulkAssign,
    bulkDueDate: mocks.bulkDueDate,
    bulkPriority: mocks.bulkPriority,
    bulkArchive: mocks.bulkArchive,
  }),
}));
vi.mock("@/hooks/mutations/task/use-duplicate-task", () => ({
  useDuplicateTask: () => ({ mutate: mocks.duplicateTask }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateTasks: mocks.canCreateTasks,
    canUpdateTasks: mocks.canUpdateTasks,
    canAssignTasks: mocks.canAssignTasks,
    canDeleteTasks: () => true,
    canUpdateLabels: () => true,
  }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { message: mocks.message, error: mocks.error },
}));

const task = (id: string, number: number, description?: string) => ({
  id,
  number,
  title: `Task ${number}`,
  description,
  projectId: "project-1",
});

function Harness() {
  useTaskActionShortcuts(useBulkSelectionStore, {
    onRenameTask: mocks.onRenameTask,
    onCreateSubtask: mocks.onCreateSubtask,
  });
  return null;
}

const press = (init: KeyboardEventInit) =>
  fireEvent.keyDown(document.body, init);
const selection = () => useBulkSelectionStore.getState();

beforeEach(() => {
  mocks.canCreateTasks.mockReturnValue(true);
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.canAssignTasks.mockReturnValue(true);
  mocks.bulkAssign.mockResolvedValue(undefined);
  mocks.bulkDueDate.mockResolvedValue(undefined);
  mocks.bulkPriority.mockResolvedValue(undefined);
  mocks.bulkArchive.mockResolvedValue(undefined);
  mocks.writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: mocks.writeText },
  });
  mocks.project = {
    id: "project-1",
    slug: "KAN",
    workspaceId: "workspace-1",
    columns: [
      { id: "todo", tasks: [task("a", 1, "  Details here  "), task("b", 2)] },
    ],
    plannedTasks: [task("c", 3)],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  render(
    <ShortcutTestWrapper>
      <Harness />
    </ShortcutTestWrapper>,
  );
});

afterEach(() => {
  cleanup();
  shortcutRegistry.reset();
  selection().clearSelection();
  selection().clearFocus();
  useBulkRequestStore.setState({ request: null, temporaryTaskId: null });
  vi.clearAllMocks();
});

describe("useTaskActionShortcuts", () => {
  it("opens the status picker for the focused task as a temporary selection", () => {
    act(() => selection().setFocusedTask("a"));

    press({ key: "s", code: "KeyS" });

    expect(selection().selectedTaskIds).toEqual(new Set(["a"]));
    expect(useBulkRequestStore.getState()).toMatchObject({
      request: "status",
      temporaryTaskId: "a",
    });
  });

  it("keeps an existing selection as the target", () => {
    act(() => {
      selection().selectTasks(["a", "b"]);
      selection().setFocusedTask("c");
    });

    press({ key: "p", code: "KeyP" });

    expect(selection().selectedTaskIds).toEqual(new Set(["a", "b"]));
    expect(useBulkRequestStore.getState()).toMatchObject({
      request: "priority",
      temporaryTaskId: null,
    });
  });

  it("does nothing without a focused or selected task", () => {
    press({ key: "s", code: "KeyS" });

    expect(useBulkRequestStore.getState().request).toBeNull();
  });

  it("assigns the selection to the current user and clears it", async () => {
    act(() => selection().selectTasks(["a", "b"]));

    press({ key: "i", code: "KeyI" });
    await act(async () => {});

    expect(mocks.bulkAssign).toHaveBeenCalledWith({
      taskIds: ["a", "b"],
      userId: "user-1",
    });
    expect(selection().selectedTaskIds.size).toBe(0);
  });

  it.each([
    { key: "i", code: "KeyI" },
    { key: "D", code: "KeyD", ctrlKey: true, shiftKey: true },
  ])(
    "keeps later selections when $code finishes after a change",
    async (key) => {
      act(() => selection().selectTasks(["a", "b"]));
      press(key);
      act(() => selection().selectTask("c"));
      await act(async () => {});

      expect(mocks.message).toHaveBeenCalledOnce();
      expect(selection().selectedTaskIds).toEqual(new Set(["c"]));
    },
  );

  it("preserves tasks selected again during a keyboard assignment", async () => {
    act(() => selection().selectTasks(["a", "b"]));
    press({ key: "i", code: "KeyI" });
    act(() => {
      selection().clearSelection();
      selection().selectTask("a");
    });
    await act(async () => {});

    expect(mocks.bulkAssign).toHaveBeenCalledWith({
      taskIds: ["a", "b"],
      userId: "user-1",
    });
    expect(selection().selectedTaskIds).toEqual(new Set(["a"]));
    expect(selection().selectionAnchorId).toBe("a");
  });

  it("removes the due date of the focused task without selecting it", async () => {
    act(() => selection().setFocusedTask("c"));

    press({ key: "D", code: "KeyD", ctrlKey: true, shiftKey: true });
    await act(async () => {});

    expect(mocks.bulkDueDate).toHaveBeenCalledWith({
      taskIds: ["c"],
      dueDate: null,
    });
    expect(selection().selectedTaskIds.size).toBe(0);
  });

  it("respects edit and assign permissions", () => {
    cleanup();
    mocks.canUpdateTasks.mockReturnValue(false);
    mocks.canAssignTasks.mockReturnValue(false);
    render(
      <ShortcutTestWrapper>
        <Harness />
      </ShortcutTestWrapper>,
    );
    act(() => selection().setFocusedTask("a"));

    press({ key: "s", code: "KeyS" });
    press({ key: "i", code: "KeyI" });

    expect(useBulkRequestStore.getState().request).toBeNull();
    expect(mocks.bulkAssign).not.toHaveBeenCalled();
  });

  it("copies the focused task's ID and title", async () => {
    act(() => selection().setFocusedTask("b"));

    press({ key: ".", code: "Period", ctrlKey: true });
    press({ key: '"', code: "Quote", ctrlKey: true, shiftKey: true });
    await act(async () => {});

    expect(mocks.writeText.mock.calls).toEqual([["KAN-2"], ["Task 2"]]);
  });

  it("copies the focused task as Markdown", async () => {
    act(() => selection().setFocusedTask("a"));
    press({ key: "c", code: "KeyC", ctrlKey: true, altKey: true });
    await act(async () => {});
    expect(mocks.writeText).toHaveBeenLastCalledWith(
      "# Task 1\n\nDetails here",
    );

    act(() => selection().setFocusedTask("b"));
    press({ key: "c", code: "KeyC", ctrlKey: true, altKey: true });
    await act(async () => {});
    expect(mocks.writeText).toHaveBeenLastCalledWith("# Task 2");
  });

  it("opens rename for the focused task or a single selected task with Shift+R", () => {
    act(() => selection().setFocusedTask("a"));
    press({ key: "R", code: "KeyR", shiftKey: true });
    expect(mocks.onRenameTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a", title: "Task 1" }),
    );

    mocks.onRenameTask.mockClear();
    act(() => {
      selection().clearFocus();
      selection().selectTasks(["b"]);
    });
    press({ key: "R", code: "KeyR", shiftKey: true });
    expect(mocks.onRenameTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "b", title: "Task 2" }),
    );

    mocks.onRenameTask.mockClear();
    act(() => selection().selectTasks(["a", "b"]));
    press({ key: "R", code: "KeyR", shiftKey: true });
    expect(mocks.onRenameTask).not.toHaveBeenCalled();
  });

  it("blocks rename when the user lacks update permission", () => {
    cleanup();
    mocks.canUpdateTasks.mockReturnValue(false);
    render(
      <ShortcutTestWrapper>
        <Harness />
      </ShortcutTestWrapper>,
    );
    act(() => selection().setFocusedTask("a"));

    press({ key: "R", code: "KeyR", shiftKey: true });

    expect(mocks.onRenameTask).not.toHaveBeenCalled();
  });

  it("supports direct priority keys 0-4, unassign, archive, duplicate, copy branch, create subtask, and e rename", async () => {
    act(() => selection().setFocusedTask("a"));

    press({ key: "0", code: "Digit0" });
    press({ key: "1", code: "Digit1" });
    press({ key: "2", code: "Digit2" });
    press({ key: "3", code: "Digit3" });
    press({ key: "4", code: "Digit4" });
    await act(async () => {});

    expect(mocks.bulkPriority.mock.calls).toEqual([
      [{ taskIds: ["a"], priority: "no-priority" }],
      [{ taskIds: ["a"], priority: "urgent" }],
      [{ taskIds: ["a"], priority: "high" }],
      [{ taskIds: ["a"], priority: "medium" }],
      [{ taskIds: ["a"], priority: "low" }],
    ]);

    press({ key: "I", code: "KeyI", shiftKey: true });
    press({ key: "Backspace", code: "Backspace", altKey: true });
    press({ key: "d", code: "KeyD", ctrlKey: true });
    press({ key: ">", code: "Period", ctrlKey: true, shiftKey: true });
    press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true });
    press({ key: "e", code: "KeyE" });
    await act(async () => {});

    expect(mocks.bulkAssign).toHaveBeenCalledWith({
      taskIds: ["a"],
      userId: null,
    });
    expect(mocks.bulkArchive).toHaveBeenCalledWith(["a"]);
    expect(mocks.duplicateTask).toHaveBeenCalledWith({ taskId: "a" });
    expect(mocks.writeText).toHaveBeenCalledWith("kan-1-task-1");
    expect(mocks.onCreateSubtask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
    );
    expect(mocks.onRenameTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
    );
  });
});
