import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import { RenameTaskDialog } from "./rename-task-dialog";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/hooks/mutations/task/use-update-task-title", () => ({
  useUpdateTaskTitle: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { error: mocks.toastError },
}));

const sampleTask = {
  id: "task-1",
  projectId: "proj-1",
  title: "Initial title",
} as Task;

afterEach(() => {
  cleanup();
  mocks.mutateAsync.mockReset();
  mocks.toastError.mockReset();
});

describe("RenameTaskDialog", () => {
  it("submits trimmed single-line title and closes on success", async () => {
    mocks.mutateAsync.mockResolvedValue({});
    const onClose = vi.fn();
    render(<RenameTaskDialog task={sampleTask} onClose={onClose} />);

    const input = await screen.findByLabelText("tasks:rename.placeholder");
    const submit = screen.getByRole("button", { name: "tasks:rename.save" });
    expect(submit).toBeDisabled();

    fireEvent.change(input, { target: { value: "  Updated title  " } });
    expect(input).toHaveValue("  Updated title  ");
    expect(submit).toBeEnabled();

    fireEvent.submit(input.closest("form") as HTMLFormElement);
    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "task-1", title: "Updated title" }),
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows an error toast and stays open when saving fails", async () => {
    mocks.mutateAsync.mockRejectedValue(new Error("fail"));
    const onClose = vi.fn();
    render(<RenameTaskDialog task={sampleTask} onClose={onClose} />);

    const input = await screen.findByLabelText("tasks:rename.placeholder");
    fireEvent.change(input, { target: { value: "Renamed" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("tasks:rename.saveError"),
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close on Escape while IME composition is active", async () => {
    const onClose = vi.fn();
    render(<RenameTaskDialog task={sampleTask} onClose={onClose} />);

    const input = await screen.findByLabelText("tasks:rename.placeholder");
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
  });
});
