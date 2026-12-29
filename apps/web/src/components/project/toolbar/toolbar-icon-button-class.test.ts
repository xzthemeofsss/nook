import { describe, expect, it } from "vite-plus/test";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { toolbarIconButtonClass } from "./toolbar-icon-button-class";

function findUnpositionedBeforeTokens(className: string): string[] {
  const tokens = className.trim().split(/\s+/).filter(Boolean);
  const hasBeforeAbsolute = tokens.includes("before:absolute");
  if (hasBeforeAbsolute) {
    return [];
  }
  return tokens.filter(
    (token) => /(?:^|:)before:/.test(token) && token !== "before:hidden",
  );
}

describe("toolbarIconButtonClass", () => {
  it("contains no unpositioned before: utilities that would create an in-flow flex item", () => {
    const mergedClasses = cn(
      buttonVariants({
        variant: "ghost",
        size: "icon-toolbar",
        className: toolbarIconButtonClass,
      }),
    );

    expect(findUnpositionedBeforeTokens(toolbarIconButtonClass)).toEqual([]);
    expect(findUnpositionedBeforeTokens(mergedClasses)).toEqual([]);
  });
});
