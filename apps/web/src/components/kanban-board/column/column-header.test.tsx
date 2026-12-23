import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { ColumnHeader } from "./column-header";
const m = vi.hoisted(() => ({
  archive: {} as {
    onClose?: () => void;
    onConfirm?: () => void;
    disabled?: boolean;
    taskCount?: number;
  },
  mutate: vi.fn(),
}));
vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/task/use-bulk-archive-tasks", () => ({
  useBulkArchiveTasks: () => ({ mutateAsync: m.mutate, isPending: false }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canUpdateTasks: () => true,
    canCreateTasks: () => true,
  }),
}));
vi.mock("../../shared/modals/archive-tasks-modal", () => ({
  ArchiveTasksModal: (props: typeof m.archive) => {
    m.archive = props;
    return null;
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("prevents archive confirmation while the board is partial and includes hidden tasks in the completed column afterward", async () => {
  const column = {
    id: "done",
    columnId: "col-done",
    name: "Done",
    slug: "done",
    isFinal: true,
    tasks: [{ id: "a" }],
  } as unknown as ProjectWithTasks["columns"][number];
  const { rerender } = render(
    <ColumnHeader
      projectId="p"
      workspaceId="w"
      column={column}
      archiveTasks={column.tasks}
      onCreateTask={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByTitle(/archiveAllTooltip/));
  rerender(
    <ColumnHeader
      projectId="p"
      workspaceId="w"
      column={column}
      archiveTasks={[{ ...column.tasks[0], id: "swap" }]}
      onCreateTask={vi.fn()}
    />,
  );
  expect(m.archive.disabled).toBe(true);
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).not.toHaveBeenCalled();
  rerender(
    <ColumnHeader
      projectId="p"
      workspaceId="w"
      column={column}
      archiveTasks={column.tasks}
      onCreateTask={vi.fn()}
      disableCollectionActions
    />,
  );
  expect(screen.getByTitle(/archiveAllTooltip/).hasAttribute("disabled")).toBe(
    true,
  );
  expect(m.archive.disabled).toBe(true);
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).not.toHaveBeenCalled();
  const complete = {
    ...column,
    tasks: [...column.tasks, { id: "b" }],
  } as typeof column;
  rerender(
    <ColumnHeader
      projectId="p"
      workspaceId="w"
      column={column}
      archiveTasks={complete.tasks}
      onCreateTask={vi.fn()}
    />,
  );
  expect(m.archive.disabled).toBe(true);
  expect(m.archive.taskCount).toBe(1);
  act(() => m.archive.onClose?.());
  fireEvent.click(screen.getByTitle(/archiveAllTooltip/));
  expect(m.archive.taskCount).toBe(2);
  m.mutate.mockResolvedValueOnce({ success: true, updatedCount: 2 });
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).toHaveBeenCalledExactlyOnceWith({
    taskIds: ["a", "b"],
    expectedColumn: {
      projectId: "p",
      workspaceId: "w",
      columnId: "col-done",
      slug: "done",
      name: "Done",
    },
  });
});

it.each(["planned", "archived"] as const)(
  "hides add and archive controls on virtual %s columns",
  (slug) => {
    const column = {
      id: slug,
      name: slug,
      slug,
      isFinal: slug === "archived",
      tasks: [{ id: "t1" }],
    } as unknown as ProjectWithTasks["columns"][number];
    render(
      <ColumnHeader
        projectId="p"
        workspaceId="w"
        column={column}
        archiveTasks={column.tasks}
        onCreateTask={vi.fn()}
      />,
    );
    expect(screen.queryByTitle(/addTask/)).toBeNull();
    expect(screen.queryByTitle(/archiveAllTooltip/)).toBeNull();
  },
);
