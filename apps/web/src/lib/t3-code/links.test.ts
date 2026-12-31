import { describe, expect, it } from "vite-plus/test";
import {
  buildNewT3CodeLaunchTarget,
  buildT3CodeNewUrls,
  buildT3CodePrompt,
  buildT3CodeThreadUrls,
  findLinkedT3CodeThread,
  isT3CodeLink,
  parseT3CodeThreadUrl,
  resolveT3CodeLaunchTarget,
  resolveT3CodeRepository,
  T3_CODE_MAX_PROMPT_LENGTH,
  T3_CODE_TASK_EXECUTION_INSTRUCTIONS,
} from "./links";

describe("parseT3CodeThreadUrl", () => {
  it("parses t3code://, t3code-dev://, t3-thread://, and hosted app.t3.codes thread links", () => {
    expect(parseT3CodeThreadUrl("t3code://threads/env-1/thread-42")).toEqual({
      environmentId: "env-1",
      threadId: "thread-42",
    });
    expect(
      parseT3CodeThreadUrl("t3code-dev://threads/env%201/mcp%3Athread-1/"),
    ).toEqual({
      environmentId: "env 1",
      threadId: "mcp:thread-1",
    });
    expect(parseT3CodeThreadUrl("t3-thread://v2/env-3/thread-77")).toEqual({
      environmentId: "env-3",
      threadId: "thread-77",
    });
    expect(parseT3CodeThreadUrl("t3-thread://v1/env-4/thread-88")).toEqual({
      environmentId: "env-4",
      threadId: "thread-88",
    });
    expect(
      parseT3CodeThreadUrl(
        "https://app.t3.codes/threads/env-2/thread-99?prompt=hi",
      ),
    ).toEqual({
      environmentId: "env-2",
      threadId: "thread-99",
    });
  });

  it("rejects non-thread URLs and foreign origins", () => {
    expect(parseT3CodeThreadUrl("t3code://new?prompt=hi")).toBeNull();
    expect(
      parseT3CodeThreadUrl("https://evil.example/threads/env-1/thread-1"),
    ).toBeNull();
    expect(parseT3CodeThreadUrl("t3code://threads/only-one")).toBeNull();
    expect(parseT3CodeThreadUrl("not a url")).toBeNull();
  });
});

describe("isT3CodeLink", () => {
  it("recognizes T3 Code thread and new-thread links", () => {
    expect(isT3CodeLink("t3code://threads/env-1/thread-1")).toBe(true);
    expect(isT3CodeLink("t3code://new?prompt=hi")).toBe(true);
    expect(isT3CodeLink("https://app.t3.codes/threads/env-1/thread-1")).toBe(
      true,
    );
    expect(isT3CodeLink("https://app.t3.codes/new?prompt=hi")).toBe(true);
    expect(isT3CodeLink("https://github.com/org/repo/pull/1")).toBe(false);
  });
});

describe("findLinkedT3CodeThread", () => {
  it("prefers explicit linkedThread over externalLinks", () => {
    const linked = findLinkedT3CodeThread({
      linkedThread: { environmentId: "env-explicit", threadId: "th-explicit" },
      externalLinks: [
        { url: "t3code://threads/env-link/th-link", title: "Older link" },
      ],
    });
    expect(linked).toMatchObject({
      environmentId: "env-explicit",
      threadId: "th-explicit",
      source: "explicit",
      desktopUrl: "t3code://threads/env-explicit/th-explicit",
      webUrl: "https://app.t3.codes/threads/env-explicit/th-explicit",
    });
  });

  it("prefers integration-managed T3 Code links and reads metadata fallback for NOK-10", () => {
    const linked = findLinkedT3CodeThread({
      externalLinks: [
        { url: "https://app.t3.codes/threads/env-manual/th-manual" },
        {
          url: "https://nook.neight.site/placeholder",
          title: "Agent run",
          resourceType: "t3_thread",
          integration: { id: "int-1", type: "t3code" },
          metadata: { environmentId: "env-int", threadId: "th-int" },
        },
      ],
    });
    expect(linked).toMatchObject({
      environmentId: "env-int",
      threadId: "th-int",
      source: "integration",
      label: "Agent run",
      desktopUrl: "t3code://threads/env-int/th-int",
    });
  });

  it("prefers bound T3 Code sessions from NOK-10, prioritizing running sessions and falling back to project environmentId", () => {
    const linked = findLinkedT3CodeThread({
      boundSessions: [
        {
          t3ThreadId: "th-old",
          environmentId: "env-1",
          t3ThreadUrl: "t3-thread://v2/env-1/th-old",
          t3ThreadTitle: "Completed run",
          t3Status: "completed",
          updatedAt: "2026-12-23T12:00:00.000Z",
        },
        {
          t3ThreadId: "th-active",
          environmentId: null,
          t3ThreadUrl: "t3-thread://th-active",
          t3ThreadTitle: "Active session",
          t3Status: "running",
          updatedAt: "2026-12-23T11:00:00.000Z",
        },
      ],
      defaultEnvironmentId: "env-project",
      externalLinks: [
        { url: "https://app.t3.codes/threads/env-manual/th-manual" },
      ],
    });
    expect(linked).toMatchObject({
      environmentId: "env-project",
      threadId: "th-active",
      source: "integration",
      label: "Active session",
      desktopUrl: "t3code://threads/env-project/th-active",
      webUrl: "https://app.t3.codes/threads/env-project/th-active",
    });
  });

  it("extracts manually attached T3 Code thread links from task resources", () => {
    const linked = findLinkedT3CodeThread({
      externalLinks: [
        {
          url: "https://github.com/org/repo/pull/12",
          resourceType: "pull_request",
        },
        {
          url: "https://app.t3.codes/threads/env-local/thread-abc",
          title: "NOK-8 implementation",
        },
      ],
    });
    expect(linked).toMatchObject({
      environmentId: "env-local",
      threadId: "thread-abc",
      source: "external-link",
      label: "NOK-8 implementation",
      desktopUrl: "t3code://threads/env-local/thread-abc",
      webUrl: "https://app.t3.codes/threads/env-local/thread-abc",
    });
  });
});

describe("resolveT3CodeRepository", () => {
  it("formats GitHub repositories as owner/repo and gitlab.com as full URL", () => {
    expect(
      resolveT3CodeRepository({
        github: { repositoryOwner: "neight", repositoryName: "nook" },
      }),
    ).toBe("neight/nook");

    expect(
      resolveT3CodeRepository({
        gitlab: {
          baseUrl: "https://gitlab.com",
          projectPath: "group/subgroup/nook",
        },
      }),
    ).toBe("https://gitlab.com/group/subgroup/nook");
  });

  it("returns undefined for unrecognized self-hosted hosts or invalid segments", () => {
    expect(
      resolveT3CodeRepository({
        gitlab: {
          baseUrl: "https://git.internal.local",
          projectPath: "team/nook",
        },
      }),
    ).toBeUndefined();
    expect(
      resolveT3CodeRepository({
        github: { repositoryOwner: "..", repositoryName: "nook" },
      }),
    ).toBeUndefined();
  });
});

describe("buildT3CodePrompt and URL builders", () => {
  it("includes ticketId, title, project, link, description, and fixed execution instructions", () => {
    const prompt = buildT3CodePrompt({
      ticketId: "NOK-8",
      title: "Add T3 Code launch entry",
      projectName: "Nook",
      taskUrl: "https://nook.neight.site/neight/task/NOK-8",
      description: "Support launching T3 Code from task views.",
    });

    expect(prompt).toContain("请完成以下 Nook 任务：");
    expect(prompt).toContain("- 任务：NOK-8 - Add T3 Code launch entry");
    expect(prompt).toContain("- 项目：Nook");
    expect(prompt).toContain(
      "- 链接：https://nook.neight.site/neight/task/NOK-8",
    );
    expect(prompt).toContain(
      "任务描述：\nSupport launching T3 Code from task views.",
    );
    expect(prompt).toContain("1. 先将任务负责人更新为当前执行的 Agent");
    expect(prompt).toContain(T3_CODE_TASK_EXECUTION_INSTRUCTIONS);
  });

  it("truncates long descriptions while preserving fixed execution instructions within 8000 chars", () => {
    const hugeDescription = "x".repeat(20_000);
    const prompt = buildT3CodePrompt({
      ticketId: "NOK-8",
      title: "Huge description",
      taskUrl: "https://nook.neight.site/neight/task/NOK-8",
      description: hugeDescription,
    });
    expect(prompt.length).toBeLessThanOrEqual(T3_CODE_MAX_PROMPT_LENGTH);
    expect(prompt).toContain("…");
    expect(prompt.endsWith(T3_CODE_TASK_EXECUTION_INSTRUCTIONS)).toBe(true);
  });

  it("builds valid desktop and web URLs for new and existing threads", () => {
    const newUrls = buildT3CodeNewUrls({
      prompt: "Task: NOK-8 - Launch",
      repository: "neight/nook",
    });
    expect(newUrls.desktopUrl.startsWith("t3code://new?")).toBe(true);
    expect(new URL(newUrls.webUrl).searchParams.get("prompt")).toBe(
      "Task: NOK-8 - Launch",
    );
    expect(new URL(newUrls.webUrl).searchParams.get("repo")).toBe(
      "neight/nook",
    );

    const threadUrls = buildT3CodeThreadUrls({
      environmentId: "env:1",
      threadId: "th/2",
    });
    expect(threadUrls.desktopUrl).toBe("t3code://threads/env%3A1/th%2F2");
    expect(threadUrls.webUrl).toBe(
      "https://app.t3.codes/threads/env%3A1/th%2F2",
    );
  });
});

describe("resolveT3CodeLaunchTarget", () => {
  const baseContext = {
    taskId: "task-1",
    ticketId: "NOK-8",
    title: "Add T3 Code entry",
    description: "Open task in T3 Code",
    taskUrl: "https://nook.neight.site/neight/task/NOK-8",
    repository: "neight/nook",
  };

  it("returns a new-thread target when no thread is linked", () => {
    const target = resolveT3CodeLaunchTarget(baseContext);
    expect(target.kind).toBe("new");
    expect(target.desktopUrl.startsWith("t3code://new?")).toBe(true);
    if (target.kind === "new") {
      expect(target.repository).toBe("neight/nook");
    }
  });

  it("returns a thread target when a T3 Code thread is linked while still allowing a fresh target", () => {
    const linkedContext = {
      ...baseContext,
      externalLinks: [
        { url: "t3code://threads/env-1/thread-9", title: "NOK-8 run" },
      ],
    };
    const primary = resolveT3CodeLaunchTarget(linkedContext);
    expect(primary.kind).toBe("thread");
    expect(primary.desktopUrl).toBe("t3code://threads/env-1/thread-9");
    expect(primary.prompt).toContain("NOK-8");

    const fresh = buildNewT3CodeLaunchTarget(linkedContext);
    expect(fresh.kind).toBe("new");
    expect(fresh.desktopUrl.startsWith("t3code://new?")).toBe(true);
  });

  it("supports an external thread resolver hook for NOK-10 extensibility", () => {
    const target = resolveT3CodeLaunchTarget(baseContext, {
      resolveLinkedThread: () => ({
        environmentId: "env-hook",
        threadId: "th-hook",
        desktopUrl: "t3code://threads/env-hook/th-hook",
        webUrl: "https://app.t3.codes/threads/env-hook/th-hook",
        source: "integration",
      }),
    });
    expect(target.kind).toBe("thread");
    expect(target.desktopUrl).toBe("t3code://threads/env-hook/th-hook");
  });

  it("injects task acceptance criteria checklist into prompts", () => {
    const target = buildNewT3CodeLaunchTarget({
      ...baseContext,
      acceptanceCriteria: [
        { text: "看板状态环区分运行中与等待中", checked: false },
        { text: "首页保留原 Dashboard", checked: true },
      ],
    });

    expect(target.prompt).toContain("验收标准：");
    expect(target.prompt).toContain("- [ ] 看板状态环区分运行中与等待中");
    expect(target.prompt).toContain("- [x] 首页保留原 Dashboard");
  });
});
