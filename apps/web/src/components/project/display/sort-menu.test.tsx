import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SortMenu } from "./sort-menu";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) =>
      options?.defaultValue ?? key,
  }),
}));

afterEach(cleanup);

function renderMenu(
  sort: Parameters<typeof SortMenu>[0]["sort"],
  onSortChange = vi.fn(),
) {
  render(
    <TooltipProvider>
      <SortMenu sort={sort} onSortChange={onSortChange} />
    </TooltipProvider>,
  );
  return { onSortChange };
}

describe("SortMenu", () => {
  it("opens the popover and selects number, priority, and completedAt with their default directions", () => {
    const { onSortChange } = renderMenu({
      field: "position",
      direction: "asc",
    });

    const trigger = screen.getByRole("button", { name: "Sort" });
    expect(trigger.className).not.toContain("bg-accent text-foreground");

    fireEvent.click(trigger);

    expect(
      screen.queryByRole("button", { name: /tasks:sort\.direction/ }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "tasks:sort.fields.number" }),
    );
    expect(onSortChange).toHaveBeenLastCalledWith({
      field: "number",
      direction: "desc",
    });

    fireEvent.click(
      screen.getByRole("button", { name: "tasks:sort.fields.priority" }),
    );
    expect(onSortChange).toHaveBeenLastCalledWith({
      field: "priority",
      direction: "desc",
    });

    fireEvent.click(screen.getByRole("button", { name: "Completion date" }));
    expect(onSortChange).toHaveBeenLastCalledWith({
      field: "completedAt",
      direction: "desc",
    });
  });

  it("highlights the trigger and toggles direction when clicking the active field or direction button", () => {
    const { onSortChange } = renderMenu({
      field: "completedAt",
      direction: "desc",
    });

    const trigger = screen.getByRole("button", { name: "Sort" });
    expect(trigger.className).toContain("bg-accent");

    fireEvent.click(trigger);

    const activeOption = screen.getByRole("button", {
      name: "Completion date",
    });
    expect(activeOption).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(activeOption);
    expect(onSortChange).toHaveBeenLastCalledWith({
      field: "completedAt",
      direction: "asc",
    });

    const directionButton = screen.getByRole("button", {
      name: "tasks:sort.direction: tasks:sort.descending",
    });
    fireEvent.click(directionButton);
    expect(onSortChange).toHaveBeenLastCalledWith({
      field: "completedAt",
      direction: "asc",
    });
  });
});
