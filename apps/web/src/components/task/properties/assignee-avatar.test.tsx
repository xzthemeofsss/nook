import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { AssigneeAvatar } from "./assignee-avatar";

afterEach(() => {
  cleanup();
});

describe("AssigneeAvatar", () => {
  it("renders a Scheme B bottom-right corner machine badge when machineName is provided", () => {
    const { container } = render(
      <AssigneeAvatar
        name="T3"
        image={null}
        assigned
        isAgent
        agentKind="t3"
        machineName="zepplin"
      />,
    );

    const badge = container.querySelector('[data-machine-badge="zepplin"]');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toBe("Z");
  });

  it("omits the machine corner badge when machineName is null or empty", () => {
    const { container } = render(
      <AssigneeAvatar
        name="Codex"
        image={null}
        assigned
        isAgent
        agentKind="codex"
        machineName="   "
      />,
    );

    expect(container.querySelector("[data-machine-badge]")).toBeNull();
  });

  it("renders distinct icon markup for each built-in agent kind", () => {
    for (const kind of ["t3", "alma", "codex", "pi"] as const) {
      const { container, unmount } = render(
        <AssigneeAvatar
          name={kind}
          image={null}
          assigned
          isAgent
          agentKind={kind}
          machineName="pve"
        />,
      );
      expect(container.querySelector("svg")).not.toBeNull();
      expect(
        container.querySelector('[data-machine-badge="pve"]')?.textContent,
      ).toBe("P");
      unmount();
    }
  });
});
