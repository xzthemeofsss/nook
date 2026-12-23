import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ProjectIconPicker } from "./project-icon-picker";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params?.emoji ? `${key}:${params.emoji}` : key,
  }),
}));

afterEach(cleanup);

function Harness({
  initial = "Layout",
  onChangeSpy,
  onSelectImageSpy,
}: {
  initial?: string;
  onChangeSpy?: (next: string) => void;
  onSelectImageSpy?: (file: File) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <ProjectIconPicker
      value={value}
      onSelectImage={onSelectImageSpy}
      onChange={(next) => {
        setValue(next);
        onChangeSpy?.(next);
      }}
    />
  );
}

describe("ProjectIconPicker", () => {
  it("selects a colored Lucide icon and resets back to Layout", () => {
    const onChange = vi.fn();
    render(<Harness onChangeSpy={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Layout" }));

    // Pick a color first; keeps popover open and updates live.
    fireEvent.click(
      screen.getByRole("button", { name: "common:projectIcon.colors.blue" }),
    );
    expect(onChange).toHaveBeenLastCalledWith("Layout:blue");

    // Search and pick Rocket while keeping the chosen color.
    fireEvent.change(
      screen.getByLabelText("settings:projectGeneral.searchIconsPlaceholder"),
      { target: { value: "rocket" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Rocket" }));
    expect(onChange).toHaveBeenLastCalledWith("Rocket:blue");

    // Reopen and reset to default.
    fireEvent.click(screen.getByRole("button", { name: "Rocket" }));
    fireEvent.click(
      screen.getByRole("button", { name: "common:projectIcon.reset" }),
    );
    expect(onChange).toHaveBeenLastCalledWith("Layout");
  });

  it("picks a preset emoji and supports custom pasted emoji input", () => {
    const onChange = vi.fn();
    render(<Harness onChangeSpy={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Layout" }));
    fireEvent.click(
      screen.getByRole("tab", { name: "common:projectIcon.tabs.emoji" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "🐝" }));
    expect(onChange).toHaveBeenLastCalledWith("🐝");

    // Reopen (opens directly on emoji tab) and apply a custom emoji not in the preset list.
    fireEvent.click(screen.getByRole("button", { name: "🐝" }));
    const emojiInput = screen.getByLabelText(
      "common:projectIcon.searchEmojiPlaceholder",
    );
    fireEvent.change(emojiInput, { target: { value: "🦖" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: /common:projectIcon.useCustomEmoji:🦖/,
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith("🦖");
  });

  it("uploads a custom image file from the image tab", () => {
    const onSelectImage = vi.fn();
    render(<Harness onSelectImageSpy={onSelectImage} />);

    fireEvent.click(screen.getByRole("button", { name: "Layout" }));
    fireEvent.click(
      screen.getByRole("tab", { name: "common:projectIcon.tabs.image" }),
    );

    const file = new File([new Uint8Array([1, 2, 3])], "logo.png", {
      type: "image/png",
    });
    const input = screen.getByLabelText("common:projectIcon.uploadImage");
    fireEvent.change(input, { target: { files: [file] } });

    expect(onSelectImage).toHaveBeenCalledWith(file);
  });
});
