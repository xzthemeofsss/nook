import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ViewPillTabs } from "./view-pill-tabs";

afterEach(cleanup);

describe("ViewPillTabs", () => {
  it("marks the active option pressed and calls onChange on selection", () => {
    const onChange = vi.fn();
    render(
      <ViewPillTabs
        ariaLabel="Project views"
        value="all"
        onChange={onChange}
        options={[
          { value: "all", label: "All projects", count: 4 },
          { value: "inProgress", label: "In progress", count: 2 },
          { value: "archived", label: "Archived", count: 1 },
        ]}
      />,
    );

    const allButton = screen.getByRole("button", { name: /All projects/ });
    const inProgressButton = screen.getByRole("button", {
      name: /In progress/,
    });

    expect(allButton).toHaveAttribute("aria-pressed", "true");
    expect(inProgressButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(inProgressButton);
    expect(onChange).toHaveBeenCalledWith("inProgress");
  });
});
