import { describe, expect, it, vi } from "vite-plus/test";
import {
  isAllowedT3CodeLaunchUrl,
  isNookDesktop,
  launchT3CodeTarget,
  openT3CodeUrl,
} from "./launcher";
import { resolveT3CodeLaunchTarget } from "./links";

describe("isAllowedT3CodeLaunchUrl", () => {
  it("allows t3code schemes and the configured T3 Code web origin only", () => {
    expect(isAllowedT3CodeLaunchUrl("t3code://new?prompt=hi")).toBe(true);
    expect(isAllowedT3CodeLaunchUrl("t3code-dev://threads/env/th")).toBe(true);
    expect(isAllowedT3CodeLaunchUrl("https://app.t3.codes/new?prompt=hi")).toBe(
      true,
    );
    expect(isAllowedT3CodeLaunchUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedT3CodeLaunchUrl("https://evil.example/new")).toBe(false);
  });
});

describe("openT3CodeUrl and launchT3CodeTarget", () => {
  it("uses a temporary hidden anchor click for custom schemes in a regular web browser", () => {
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi.fn();
    const anchor = {
      href: "",
      rel: "",
      style: { display: "" },
      click,
      remove,
    };
    const fakeDoc = {
      body: { appendChild },
      createElement: vi.fn(() => anchor),
    } as unknown as Document;
    const open = vi.fn();
    const fakeWin = { open } as unknown as Window;

    expect(isNookDesktop(fakeWin)).toBe(false);
    const launched = openT3CodeUrl("t3code://new?prompt=hello", {
      win: fakeWin,
      doc: fakeDoc,
    });

    expect(launched).toBe(true);
    expect(anchor.href).toBe("t3code://new?prompt=hello");
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(click).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
  });

  it("uses window.open in Nook Desktop so Electrobun routes via new-window-open without reloading", () => {
    const open = vi.fn();
    const fakeWin = { open, __NOOK_DESKTOP__: true } as unknown as Window & {
      __NOOK_DESKTOP__: boolean;
    };

    expect(isNookDesktop(fakeWin)).toBe(true);
    const launched = openT3CodeUrl("t3code://threads/env-1/th-1", {
      win: fakeWin,
      doc: null,
    });

    expect(launched).toBe(true);
    expect(open).toHaveBeenCalledWith(
      "t3code://threads/env-1/th-1",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("opens T3 Code web fallback in a new browser tab", () => {
    const open = vi.fn();
    const fakeWin = { open } as unknown as Window;
    const target = resolveT3CodeLaunchTarget({
      taskId: "t1",
      ticketId: "NOK-8",
      title: "Run in T3",
      taskUrl: "https://nook.neight.site/w/task/NOK-8",
    });

    const result = launchT3CodeTarget(target, "web", { win: fakeWin });
    expect(result.ok).toBe(true);
    expect(open).toHaveBeenCalledWith(
      target.webUrl,
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("rejects disallowed URLs without invoking browser APIs", () => {
    const open = vi.fn();
    const fakeWin = { open } as unknown as Window;
    expect(openT3CodeUrl("javascript:alert(1)", { win: fakeWin })).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});
