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
import { toast } from "@/lib/toast";
import { AddBoardColumn } from "./add-board-column";

const m = vi.hoisted(() => ({
  createColumn: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/mutations/column/use-create-column", () => ({
  useCreateColumn: () => ({ mutateAsync: m.createColumn, isPending: false }),
}));

describe("AddBoardColumn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.createColumn.mockResolvedValue({});
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });

  afterEach(cleanup);

  it("creates a column with color and done flag directly from the board", async () => {
    render(<AddBoardColumn projectId="p1" />);

    fireEvent.click(
      screen.getByRole("button", { name: "settings:columnEditor.addColumn" }),
    );
    const input = screen.getByRole("textbox", {
      name: "settings:columnEditor.newColumnPlaceholder",
    });
    fireEvent.change(input, { target: { value: "  QA Review  " } });

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.pickColorTitle",
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Amber" }));

    fireEvent.click(
      screen.getByRole("switch", {
        name: "settings:columnEditor.newColumnDoneAria",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.addColumnAction",
      }),
    );

    await waitFor(() =>
      expect(m.createColumn).toHaveBeenCalledWith({
        projectId: "p1",
        data: {
          name: "QA Review",
          icon: "Circle",
          color: "yellow",
          isFinal: true,
        },
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "settings:columnEditor.addColumn" }),
      ).toBeInTheDocument(),
    );
  });

  it("cancels and resets on Escape without submitting", () => {
    render(<AddBoardColumn projectId="p1" />);

    fireEvent.click(
      screen.getByRole("button", { name: "settings:columnEditor.addColumn" }),
    );
    const input = screen.getByRole("textbox", {
      name: "settings:columnEditor.newColumnPlaceholder",
    });
    fireEvent.change(input, { target: { value: "Draft" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(m.createColumn).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "settings:columnEditor.addColumn" }),
    ).toBeInTheDocument();
  });

  it("shows an error toast when creation fails", async () => {
    m.createColumn.mockRejectedValue(new Error("Column already exists"));
    render(<AddBoardColumn projectId="p1" />);

    fireEvent.click(
      screen.getByRole("button", { name: "settings:columnEditor.addColumn" }),
    );
    const input = screen.getByRole("textbox", {
      name: "settings:columnEditor.newColumnPlaceholder",
    });
    fireEvent.change(input, { target: { value: "Duplicate" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:columnEditor.addColumnAction",
      }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Column already exists"),
    );
  });

  it("uses an inset focus-visible ring on the trigger button", () => {
    render(<AddBoardColumn projectId="p1" />);
    const button = screen.getByRole("button", {
      name: "settings:columnEditor.addColumn",
    });
    expect(button).toHaveClass(
      "focus-visible:outline-none",
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
      "focus-visible:ring-inset",
    );
  });
});
