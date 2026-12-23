import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import ConvertTaskToProjectModal from "./convert-task-to-project-modal";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  convertTaskToProject: vi.fn(),
  canDeleteTasks: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  getTask: vi.fn(),
  getRelations: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/components/project-icon/project-icon-picker", () => ({
  ProjectIconPicker: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <button
      type="button"
      data-testid="icon-picker"
      onClick={() => onChange("Rocket:blue")}
    >
      {value}
    </button>
  ),
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DialogContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogDescription: ({ children }: { children: ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@/hooks/mutations/task/use-convert-task-to-project", () => ({
  useConvertTaskToProject: () => ({
    mutateAsync: mocks.convertTaskToProject,
    isPending: false,
  }),
}));
vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: () => mocks.getTask(),
}));
vi.mock("@/hooks/queries/task-relation/use-get-task-relations", () => ({
  default: () => mocks.getRelations(),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "ws-1", name: "Nook" } }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canDeleteTasks: mocks.canDeleteTasks }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

beforeEach(() => {
  mocks.canDeleteTasks.mockReturnValue(true);
  mocks.getTask.mockReturnValue({
    data: { id: "task-1", description: "Full description from server" },
  });
  mocks.getRelations.mockReturnValue({
    data: [
      { id: "r1", relationType: "subtask", sourceTaskId: "task-1" },
      { id: "r2", relationType: "subtask", sourceTaskId: "task-1" },
    ],
  });
  mocks.convertTaskToProject.mockResolvedValue({
    project: { id: "proj-new", name: "Launch Website", slug: "LW" },
    sourceProjectId: "proj-old",
    sourceTaskId: "task-1",
    sourceTaskAction: "archive",
    migratedTaskIds: ["sub-1", "sub-2"],
    migratedCount: 2,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ConvertTaskToProjectModal", () => {
  it("pre-fills name, key, description and submits conversion then navigates to the new project", async () => {
    const onClose = vi.fn();
    render(
      <ConvertTaskToProjectModal
        open
        workspaceId="ws-1"
        onClose={onClose}
        task={{
          id: "task-1",
          title: "Launch Website",
          description: "Initial notes",
        }}
      />,
    );

    const nameInput = screen.getByPlaceholderText(
      "common:modals.createProject.projectName",
    );
    const keyInput = screen.getByLabelText(
      "common:modals.createProject.keyLabel",
    );
    const descInput = screen.getByLabelText(
      "tasks:convertToProject.projectDescriptionLabel",
    );

    expect(nameInput).toHaveValue("Launch Website");
    expect(keyInput).toHaveValue("LW");
    expect(descInput).toHaveValue("Full description from server");

    fireEvent.click(screen.getByTestId("icon-picker"));
    fireEvent.click(
      screen.getByRole("button", {
        name: "tasks:convertToProject.submitButton",
      }),
    );

    await waitFor(() =>
      expect(mocks.convertTaskToProject).toHaveBeenCalledWith({
        taskId: "task-1",
        name: "Launch Website",
        slug: "LW",
        icon: "Rocket:blue",
        description: "Full description from server",
        sourceTaskAction: "archive",
      }),
    );

    expect(onClose).toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/board",
      params: { workspaceId: "ws-1", projectId: "proj-new" },
    });
  });

  it("hides the delete original task option when task:delete is denied", () => {
    mocks.canDeleteTasks.mockReturnValue(false);
    render(
      <ConvertTaskToProjectModal
        open
        workspaceId="ws-1"
        onClose={vi.fn()}
        task={{
          id: "task-1",
          title: "Launch Website",
          description: null,
        }}
      />,
    );

    expect(
      screen.getByText("tasks:convertToProject.archiveSourceTitle"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("tasks:convertToProject.deleteSourceTitle"),
    ).not.toBeInTheDocument();
  });
});
