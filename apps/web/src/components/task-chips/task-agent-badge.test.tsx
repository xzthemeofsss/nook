import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import { TaskAgentBadge } from "./task-agent-badge";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "ws-1", slug: "personal" } }),
}));

vi.mock("@/components/task/task-assignee-popover", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

afterEach(cleanup);

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const baseTask: Task = {
  id: "task-23",
  title: "Optimize Nook",
  number: 23,
  description: null,
  status: "in-progress",
  priority: "high",
  startDate: null,
  dueDate: null,
  position: 0,
  createdAt: "2026-12-31T00:00:00.000Z",
  userId: "agt-t3",
  executionMachine: "zepplin",
  assigneeId: "agt-t3",
  assigneeName: "T3 Code",
  assigneeAgentKind: "t3",
  projectId: "proj-1",
  t3CodeLinks: [
    {
      id: "lnk-1",
      t3ThreadId: "th-23",
      environmentId: "env-1",
      machineName: "zepplin",
      t3ThreadUrl: "t3-thread://v2/env-1/th-23",
      t3ThreadTitle: "NOK-23",
      t3Status: "waiting",
      statusSummary: "Waiting for approval",
      updatedAt: "2026-12-31T03:00:00.000Z",
    },
  ],
};

describe("TaskAgentBadge", () => {
  it("renders a single T3 avatar with an outer status ring and tooltip when assigned to T3 with a bound session", () => {
    const view = renderWithClient(
      <TaskAgentBadge
        task={baseTask}
        workspaceId="ws-1"
        projectSlug="NOK"
        showAssignees
        assigneeName="T3 Code"
        assigneeImage={null}
        assigneeIsAgent
        assigneeAgentKind="t3"
        executionMachine="zepplin"
      />,
    );

    const ring = view.container.querySelector(
      "[data-t3-status-ring='waiting']",
    );
    expect(ring).not.toBeNull();
    expect(ring?.getAttribute("class")).toContain("text-amber-400");
    expect(
      view.container.querySelector("[data-t3-status-indicator='waiting']"),
    ).not.toBeNull();

    const avatarButton = screen.getByRole("button", {
      name: "T3 Code · zepplin",
    });
    expect(avatarButton).toHaveAttribute("data-t3-status", "waiting");
    expect(avatarButton.getAttribute("title")).toContain(
      "Waiting for approval",
    );
    expect(
      screen.queryByRole("button", { name: "tasks:t3Code.openThread" }),
    ).toBeNull();
  });

  it("renders a spinning arc ring for running T3 sessions", () => {
    const firstLink = baseTask.t3CodeLinks?.[0];
    if (!firstLink) throw new Error("Expected initial T3 link");

    const view = renderWithClient(
      <TaskAgentBadge
        task={{
          ...baseTask,
          t3CodeLinks: [
            {
              ...firstLink,
              t3Status: "running",
            },
          ],
        }}
        workspaceId="ws-1"
        projectSlug="NOK"
        showAssignees
        assigneeName="T3 Code"
        assigneeImage={null}
        assigneeIsAgent
        assigneeAgentKind="t3"
        executionMachine="zepplin"
      />,
    );

    const ring = view.container.querySelector(
      "[data-t3-status-ring='running']",
    );
    expect(ring).not.toBeNull();
    expect(ring?.getAttribute("class")).toContain("animate-spin");
  });

  it("keeps controls separate when assigned to a non-T3 agent or human", () => {
    const view = renderWithClient(
      <TaskAgentBadge
        task={{ ...baseTask, assigneeAgentKind: "codex" }}
        workspaceId="ws-1"
        projectSlug="NOK"
        showAssignees
        assigneeName="Codex"
        assigneeImage={null}
        assigneeIsAgent
        assigneeAgentKind="codex"
        executionMachine="zepplin"
      />,
    );

    expect(view.container.querySelector("[data-t3-status-ring]")).toBeNull();
    expect(
      screen.getByRole("button", { name: "tasks:t3Code.openThread" }),
    ).toBeInTheDocument();
  });
});
