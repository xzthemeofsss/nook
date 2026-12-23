import {
  CheckCircle2,
  Circle,
  CircleDashed,
  CircleDot,
  CircleX,
  Search,
} from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { getColumnIcon } from "./column";
import { resolveColumnColor } from "./column-color";

describe("stored column icons", () => {
  it.each([
    "__proto__",
    "constructor",
    "toString",
    "hasOwnProperty",
    "unknown-icon",
  ])("uses safe fallbacks for %s", (name) => {
    expect(getColumnIcon("to-do", false, name).type).toBe(Circle);
    expect(getColumnIcon("done", true, name).type).toBe(CheckCircle2);
    expect(getColumnIcon(name, false).type).toBe(Circle);
    expect(() =>
      renderToStaticMarkup(getColumnIcon("to-do", false, name)),
    ).not.toThrow();
  });

  it("keeps selected and default icons including backlog, canceled, and legacy in-review", () => {
    expect(getColumnIcon("backlog").type).toBe(CircleDashed);
    expect(getColumnIcon("to-do").type).toBe(Circle);
    expect(getColumnIcon("to-do", false, "CircleDot").type).toBe(CircleDot);
    expect(getColumnIcon("in-progress").type).toBe(CircleDot);
    expect(getColumnIcon("in-review").type).toBe(Search);
    expect(getColumnIcon("done").type).toBe(CheckCircle2);
    expect(getColumnIcon("canceled").type).toBe(CircleX);
  });

  it("resolves named and hex column colors and ignores invalid values", () => {
    expect(resolveColumnColor("blue")).toBe("var(--color-blue-600)");
    expect(resolveColumnColor("purple")).toBe("var(--color-violet-500)");
    expect(resolveColumnColor("#ff5500")).toBe("#ff5500");
    expect(resolveColumnColor("#0f8")).toBe("#0f8");
    expect(resolveColumnColor(null)).toBeUndefined();
    expect(resolveColumnColor(undefined)).toBeUndefined();
    expect(resolveColumnColor("   ")).toBeUndefined();
    expect(resolveColumnColor("not-a-color")).toBeUndefined();
    expect(resolveColumnColor("javascript:alert(1)")).toBeUndefined();
  });

  it("applies resolved color style only when color is valid", () => {
    const colored = getColumnIcon("to-do", false, null, "blue");
    expect(colored.props.style).toEqual({ color: "var(--color-blue-600)" });
    expect(colored.props.className).toBe("w-4 h-4");

    const hexColored = getColumnIcon("done", true, null, "#22c55e");
    expect(hexColored.props.style).toEqual({ color: "#22c55e" });
    expect(hexColored.props.className).toBe("w-4 h-4");

    const uncolored = getColumnIcon("to-do", false, null, null);
    expect(uncolored.props.style).toBeUndefined();
    expect(uncolored.props.className).toBe("w-4 h-4 text-muted-foreground");

    const invalid = getColumnIcon("to-do", false, null, "not-a-color");
    expect(invalid.props.style).toBeUndefined();
    expect(invalid.props.className).toBe("w-4 h-4 text-muted-foreground");
  });
});
