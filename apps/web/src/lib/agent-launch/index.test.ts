import { describe, expect, it } from "vite-plus/test";
import {
  buildAgentCliCommand,
  findBoundAgentSessionLink,
  resolveTaskEntryAgentKind,
} from "./index";

describe("agent-launch helpers", () => {
  it("resolves entry agent kind from bound sessions first, then assignee kind, defaulting to t3", () => {
    expect(
      resolveTaskEntryAgentKind({
        assigneeAgentKind: "codex",
        hasBoundT3Thread: true,
      }),
    ).toBe("t3");

    expect(
      resolveTaskEntryAgentKind({
        assigneeAgentKind: "codex",
        hasBoundT3Thread: false,
        boundExternalSession: {
          kind: "pi",
          url: "com.earendil.pi-roam://session/1",
          title: "Pi Session",
        },
      }),
    ).toBe("pi");

    expect(
      resolveTaskEntryAgentKind({
        assigneeAgentKind: "alma",
        hasBoundT3Thread: false,
      }),
    ).toBe("alma");

    expect(
      resolveTaskEntryAgentKind({
        assigneeAgentKind: null,
        hasBoundT3Thread: false,
      }),
    ).toBe("t3");
  });

  it("detects bound non-T3 session links from metadata, resourceType, or protocol", () => {
    const links = [
      {
        url: "https://github.com/org/repo/pull/1",
        resourceType: "pull_request",
      },
      {
        url: "com.earendil.pi-roam://threads/abc",
        title: "Pi Thread",
      },
      {
        url: "https://alma.example.com/sessions/42",
        metadata: { agentKind: "alma" },
        title: "Alma Session",
      },
    ];

    expect(findBoundAgentSessionLink(links)).toEqual({
      kind: "pi",
      url: "com.earendil.pi-roam://threads/abc",
      title: "Pi Thread",
    });
    expect(findBoundAgentSessionLink(links, "alma")).toEqual({
      kind: "alma",
      url: "https://alma.example.com/sessions/42",
      title: "Alma Session",
    });
  });

  it("rejects unsafe protocols like javascript: when scanning session links", () => {
    expect(
      findBoundAgentSessionLink([
        {
          url: "javascript:alert(1)",
          metadata: { agentKind: "alma" },
        },
      ]),
    ).toBeNull();
  });

  it("builds shell-safe CLI launch commands for codex and pi", () => {
    expect(buildAgentCliCommand("codex", "Fix NOK-14's avatar")).toBe(
      "codex 'Fix NOK-14'\"'\"'s avatar'",
    );
    expect(buildAgentCliCommand("pi", "Check PVE CT 117")).toBe(
      "pi 'Check PVE CT 117'",
    );
  });
});
