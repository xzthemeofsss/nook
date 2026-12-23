import { describe, expect, it } from "vite-plus/test";
import { isPlainSequenceCandidate, keyboardEventToCombo } from "./key-recorder";

const event = (
  key: string,
  code: string,
  extra: Partial<
    Pick<
      KeyboardEvent,
      "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "isComposing" | "keyCode"
    >
  > = {},
) => ({
  key,
  code,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  isComposing: false,
  keyCode: 0,
  ...extra,
});

describe("keyboardEventToCombo", () => {
  it("ignores modifier-only, escape, dead, and IME composition events", () => {
    expect(keyboardEventToCombo(event("Shift", "ShiftLeft"), true)).toBeNull();
    expect(keyboardEventToCombo(event("Meta", "MetaLeft"), true)).toBeNull();
    expect(keyboardEventToCombo(event("Escape", "Escape"), true)).toBeNull();
    expect(keyboardEventToCombo(event("Dead", "Backquote"), true)).toBeNull();
    expect(
      keyboardEventToCombo(event("a", "KeyA", { isComposing: true }), true),
    ).toBeNull();
    expect(
      keyboardEventToCombo(event("a", "KeyA", { keyCode: 229 }), true),
    ).toBeNull();
  });

  it("maps platform modifiers into canonical combo strings", () => {
    expect(
      keyboardEventToCombo(event("k", "KeyK", { metaKey: true }), true),
    ).toBe("mod+k");
    expect(
      keyboardEventToCombo(event("k", "KeyK", { ctrlKey: true }), true),
    ).toBe("ctrl+k");
    expect(
      keyboardEventToCombo(event("k", "KeyK", { ctrlKey: true }), false),
    ).toBe("mod+k");
    expect(
      keyboardEventToCombo(
        event("T", "KeyT", { altKey: true, shiftKey: true }),
        true,
      ),
    ).toBe("alt+shift+t");
  });

  it("handles shifted symbol keys without redundant shift and physical keys under Option", () => {
    expect(
      keyboardEventToCombo(event("?", "Slash", { shiftKey: true }), true),
    ).toBe("?");
    expect(
      keyboardEventToCombo(
        event("<", "Comma", { metaKey: true, shiftKey: true }),
        true,
      ),
    ).toBe("mod+shift+,");
    expect(
      keyboardEventToCombo(event("¨", "KeyU", { altKey: true }), true),
    ).toBe("alt+u");
  });

  it("normalizes special keys", () => {
    expect(keyboardEventToCombo(event(" ", "Space"), true)).toBe("space");
    expect(
      keyboardEventToCombo(
        event("Backspace", "Backspace", { altKey: true }),
        true,
      ),
    ).toBe("alt+backspace");
    expect(keyboardEventToCombo(event("ArrowDown", "ArrowDown"), false)).toBe(
      "arrowdown",
    );
  });
});

describe("isPlainSequenceCandidate", () => {
  it("accepts single lowercase letters and digits only", () => {
    expect(isPlainSequenceCandidate("g")).toBe(true);
    expect(isPlainSequenceCandidate("0")).toBe(true);
    expect(isPlainSequenceCandidate("shift+g")).toBe(false);
    expect(isPlainSequenceCandidate("mod+k")).toBe(false);
    expect(isPlainSequenceCandidate("enter")).toBe(false);
    expect(isPlainSequenceCandidate("?")).toBe(false);
  });
});
