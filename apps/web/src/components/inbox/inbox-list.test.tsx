import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { afterEach, expect, it, vi } from "vite-plus/test";
import en from "@i18n/en-US.json";
import type { AssignedTasks } from "@/fetchers/task/get-assigned-tasks";
import type { Notification } from "@/types/notification";
import { InboxList } from "./inbox-list";

const markRead = vi.fn();
const clear = vi.fn();
vi.mock(
  "@/hooks/mutations/notification/use-mark-all-notifications-as-read",
  () => ({
    default: () => ({ mutate: markRead }),
  }),
);
vi.mock("@/hooks/mutations/notification/use-clear-notifications", () => ({
  default: () => ({ mutate: clear }),
}));
vi.mock("./use-inbox-shortcuts", () => ({ useInboxShortcuts: vi.fn() }));
vi.mock("./inbox-list-item", () => ({ InboxListItem: () => null }));

afterEach(() => {
  cleanup();
  markRead.mockClear();
  clear.mockClear();
});

it("keeps notification counts and compact actions independently accessible", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en-US", resources: { "en-US": en } });
  const notifications = Array.from(
    { length: 1001 },
    (_, index) =>
      ({
        id: String(index),
        createdAt: "2026-07-12T10:00:00Z",
        isRead: false,
      }) as Notification,
  );
  render(
    <I18nextProvider i18n={i18n}>
      <InboxList
        notifications={notifications}
        workspaceId="workspace-1"
        selectedId={undefined}
        onSelect={vi.fn()}
      />
    </I18nextProvider>,
  );
  const filters = within(
    screen.getByRole("group", { name: en.notifications.inbox.filters.label }),
  );
  const notificationsTab = filters.getByRole("button", {
    name: `${en.notifications.inbox.filters.notifications} 1001`,
  });
  expect(notificationsTab).toHaveAttribute("aria-pressed", "true");

  const mark = screen.getByRole("button", {
    name: en.common.actions.markAllRead,
  });
  expect(mark).toHaveAttribute("title", en.common.actions.markAllRead);
  fireEvent.click(mark);
  expect(markRead).toHaveBeenCalledTimes(1);

  fireEvent.click(
    screen.getByRole("button", { name: en.notifications.clearAll }),
  );
  expect(clear).not.toHaveBeenCalled();
  const dialog = within(
    screen.getByRole("alertdialog", {
      name: en.notifications.clearDialogTitle,
    }),
  );
  fireEvent.click(
    dialog.getByRole("button", { name: en.common.actions.clearAll }),
  );
  expect(clear).toHaveBeenCalledTimes(1);
});

it("switches between Agent and My tasks tabs, filters by machine, and selects items", async () => {
  const i18n = createInstance();
  await i18n.init({ lng: "en-US", resources: { "en-US": en } });
  const onSelectRun = vi.fn();
  const onSelectTask = vi.fn();
  const onSelectMachine = vi.fn();

  const assignedTasks: AssignedTasks = {
    total: 1,
    tasks: [
      {
        id: "task-25",
        title: "Review deployment script",
        number: 25,
        status: "to-do",
        priority: "high",
        dueDate: null,
        projectId: "proj-1",
        projectName: "Nook",
        projectSlug: "NOK",
        projectIcon: null,
        statusName: "To Do",
        statusIcon: "circle",
        labels: [],
      },
    ],
  };

  render(
    <I18nextProvider i18n={i18n}>
      <InboxList
        notifications={[]}
        workspaceId="workspace-1"
        selectedId={undefined}
        onSelect={vi.fn()}
        selectedMachine=""
        onSelectMachine={onSelectMachine}
        onSelectRun={onSelectRun}
        assignedTasks={assignedTasks}
        onSelectTask={onSelectTask}
        agentRuns={{
          summary: {
            needsAttention: 1,
            waiting: 1,
            running: 1,
            completed: 0,
            failed: 0,
            settled: 0,
            total: 2,
          },
          machines: ["odo", "zepplin"],
          items: [
            {
              id: "run-wait",
              taskId: "task-23",
              projectId: "proj-1",
              integrationId: null,
              t3ProjectId: "t3-1",
              environmentId: "env-1",
              machineName: "zepplin",
              t3ThreadId: "th-23",
              t3ThreadTitle: "NOK-23",
              t3ThreadUrl: "t3-thread://v2/env-1/th-23",
              t3Status: "waiting",
              statusSummary: "Waiting for decision",
              latestRunId: null,
              nookAgentId: null,
              nookAgentName: "T3 Code",
              providerInstanceId: "antigravity",
              model: "gemini-4-neon",
              runtimeMode: "full-access",
              interactionMode: "default",
              lastSyncedAt: "2026-12-31T03:00:00Z",
              lastMappedColumnSlug: "in-progress",
              createdAt: "2026-12-31T02:00:00Z",
              updatedAt: "2026-12-31T03:00:00Z",
              taskNumber: 23,
              taskTitle: "Optimize Nook",
              taskStatus: "in-progress",
              taskPriority: "high",
              taskExecutionMachine: "zepplin",
              projectName: "Nook",
              projectSlug: "NOK",
              projectIcon: null,
            },
          ],
        }}
      />
    </I18nextProvider>,
  );

  const filters = within(
    screen.getByRole("group", { name: en.notifications.inbox.filters.label }),
  );
  fireEvent.click(filters.getByRole("button", { name: /Agent/i }));

  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "zepplin" },
  });
  expect(onSelectMachine).toHaveBeenCalledWith("zepplin");

  fireEvent.click(screen.getByRole("button", { name: /NOK-23/ }));
  expect(onSelectRun).toHaveBeenCalledWith(
    expect.objectContaining({ id: "run-wait", taskId: "task-23" }),
  );

  fireEvent.click(
    filters.getByRole("button", {
      name: `${en.navigation.sidebar.myTasks} 1`,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: /NOK-25/ }));
  expect(onSelectTask).toHaveBeenCalledWith(
    expect.objectContaining({ id: "task-25" }),
  );
});
