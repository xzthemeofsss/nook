import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { TaskAcceptanceCriteria } from "./task-acceptance-criteria";

const mocks = vi.hoisted(() => ({
  canUpdateTasks: vi.fn(),
  mutateAsync: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canUpdateTasks: mocks.canUpdateTasks,
  }),
}));

vi.mock("@/hooks/mutations/task/use-update-task-acceptance-criteria", () => ({
  useUpdateTaskAcceptanceCriteria: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));

vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError },
}));

beforeEach(() => {
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.mutateAsync.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("TaskAcceptanceCriteria", () => {
  it("toggles, adds, and removes acceptance criteria items", async () => {
    render(
      <TaskAcceptanceCriteria
        taskId="task-23"
        items={[
          { id: "ac-1", text: "Unit tests pass", checked: false },
          { id: "ac-2", text: "No regressions", checked: true },
        ]}
      />,
    );

    expect(screen.getByText("1/2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Unit tests pass" }));
    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        taskId: "task-23",
        acceptanceCriteria: [
          { id: "ac-1", text: "Unit tests pass", checked: true },
          { id: "ac-2", text: "No regressions", checked: true },
        ],
      }),
    );

    const input = screen.getByLabelText("tasks:acceptanceCriteria.placeholder");
    fireEvent.change(input, { target: { value: "Verify in browser" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenLastCalledWith({
        taskId: "task-23",
        acceptanceCriteria: [
          { id: "ac-1", text: "Unit tests pass", checked: false },
          { id: "ac-2", text: "No regressions", checked: true },
          expect.objectContaining({
            text: "Verify in browser",
            checked: false,
          }),
        ],
      }),
    );
  });
});
