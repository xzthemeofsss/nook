import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useCustomShortcutsStore } from "@/lib/shortcuts/custom-shortcuts";
import { ProjectSearch } from "./project-search";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(() => {
  cleanup();
  useCustomShortcutsStore.getState().resetAllShortcuts();
});

function Harness() {
  const [value, setValue] = useState("");
  return <ProjectSearch value={value} onChange={setValue} />;
}

it("starts as an icon and opens a search field", () => {
  render(<Harness />);
  expect(screen.queryByRole("searchbox")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "tasks:toolbar.search" }));
  const field = screen.getByRole("searchbox", { name: "tasks:toolbar.search" });
  expect(field).toHaveFocus();

  fireEvent.change(field, { target: { value: "invite" } });
  fireEvent.blur(field);
  expect(screen.getByRole("searchbox")).toHaveValue("invite");
});

it("opens with the effective findInProject shortcut", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "f", code: "KeyF", ctrlKey: true });
  expect(screen.getByRole("searchbox")).toHaveFocus();
});

it("respects custom findInProject bindings", () => {
  useCustomShortcutsStore
    .getState()
    .setShortcutKeys("findInProject", ["mod+shift+f"]);
  render(<Harness />);
  fireEvent.keyDown(window, { key: "f", code: "KeyF", ctrlKey: true });
  expect(screen.queryByRole("searchbox")).toBeNull();

  fireEvent.keyDown(window, {
    key: "F",
    code: "KeyF",
    ctrlKey: true,
    shiftKey: true,
  });
  expect(screen.getByRole("searchbox")).toHaveFocus();
});
