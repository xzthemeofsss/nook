import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { type Editor, Extension } from "@tiptap/core";
import TaskItem from "@tiptap/extension-task-item";
import { EditorView } from "@tiptap/pm/view";
import { describe, expect, it, vi } from "vite-plus/test";
import getExternalLinkPreview from "@/fetchers/external-link/get-external-link-preview";
import { toast } from "@/lib/toast";
import { uploadTaskImage } from "@/lib/upload-task-image";
import TaskDescription from "./task-description";

const mocks = vi.hoisted(() => ({
  t: (key: string) => key,
  save: vi.fn(),
  editor: null as Editor | null,
  tasks: new Map<
    string,
    {
      id: string;
      description: string;
      projectId?: string;
      workspaceId?: string;
    }
  >(),
}));

// Only the extensions that pull in browser-only machinery are replaced, and
// they are replaced with real (inert) Tiptap extensions rather than plain
// objects, so `useEditor` builds a genuine editor. The editor lifecycle is the
// thing under test here; stubbing it out is what let the previous version of
// this file pass while #1580 was still broken.
function inert(name: string) {
  return Extension.create({
    name,
    onCreate() {
      mocks.editor = this.editor;
    },
  });
}

vi.mock("./extensions/shiki-code-block", () => ({
  ShikiCodeBlock: inert("shikiCodeBlockStub"),
}));
vi.mock("./extensions/mermaid-block", () => ({
  MermaidBlock: inert("mermaidBlockStub"),
}));
vi.mock("./extensions/embed-block", () => ({
  EmbedBlock: inert("embedBlockStub"),
}));
vi.mock("./extensions/attachment-card", () => ({
  AttachmentCard: inert("attachmentCardStub"),
}));
vi.mock("./extensions/kaneo-issue-link", () => ({
  KaneoIssueLink: inert("kaneoIssueLinkStub"),
}));
vi.mock("./extensions/task-item-with-checkbox", () => ({
  TaskItemWithCheckbox: TaskItem,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mocks.t }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));
vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: (taskId: string) => ({ data: mocks.tasks.get(taskId) }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace-1" } }),
}));
vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({
    useGetActiveWorkspaceUsers: () => ({
      data: { members: [{ userId: "other", user: { name: "Other user" } }] },
    }),
  }),
);
vi.mock("@/hooks/queries/workspace-users/use-get-project-members", () => ({
  default: ({
    projectId,
    workspaceId,
  }: {
    projectId: string;
    workspaceId: string;
  }) => ({
    data:
      projectId === "project-1" && workspaceId === "workspace-1"
        ? [{ id: "ada", name: "Ada" }]
        : projectId === "project-2" && workspaceId === "workspace-2"
          ? [{ id: "bob", name: "Bob" }]
          : [],
  }),
}));
vi.mock("@/hooks/mutations/task/use-update-task-description", () => ({
  useUpdateTaskDescription: () => ({ mutateAsync: mocks.save }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: () => true }),
}));
vi.mock("@/lib/toast", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));
vi.mock("@/lib/upload-task-image", () => ({ uploadTaskImage: vi.fn() }));
vi.mock("@/fetchers/external-link/get-external-link-preview", () => ({
  default: vi.fn(),
}));
vi.mock("@/lib/shiki-highlighter", () => ({
  getSharedShikiHighlighter: () => new Promise(() => {}),
}));

describe("TaskDescription", () => {
  it("offers members of the task's project even under another workspace's route", async () => {
    const coords = vi
      .spyOn(EditorView.prototype, "coordsAtPos")
      .mockReturnValue({
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      });
    const taskId = "mention-picker";
    mocks.tasks.set(taskId, {
      id: taskId,
      description: "",
      projectId: "project-1",
      workspaceId: "workspace-1",
    });
    mocks.editor = null;
    mocks.save.mockClear();
    const { unmount, rerender } = render(<TaskDescription taskId={taskId} />);
    try {
      await waitFor(() => expect(mocks.editor?.isDestroyed).toBe(false));
      await new Promise(requestAnimationFrame);
      act(() => {
        mocks.editor!.commands.insertContent("@");
      });
      const member = await screen.findByText("Ada");
      expect(screen.queryByText("Other user")).toBeNull();
      fireEvent.click(member);
      await waitFor(() =>
        expect(mocks.save.mock.calls.at(-1)?.[0].description).toContain(
          '<kaneo-mention id="ada" label="Ada"></kaneo-mention>',
        ),
      );
      const previousEditor = mocks.editor;
      mocks.tasks.set("another-project", {
        id: "another-project",
        description: "",
        projectId: "project-2",
        workspaceId: "workspace-2",
      });
      rerender(<TaskDescription taskId="another-project" />);
      await new Promise(requestAnimationFrame);
      expect(mocks.editor).toBe(previousEditor);
      act(() => {
        mocks.editor!.commands.insertContent("@");
      });
      const nextMember = await screen.findByText("Bob");
      expect(screen.queryByText("Ada")).toBeNull();
      expect(screen.queryByText("Other user")).toBeNull();
      fireEvent.click(nextMember);
      await waitFor(() =>
        expect(mocks.save).toHaveBeenLastCalledWith(
          expect.objectContaining({
            id: "another-project",
            description: expect.stringContaining('<kaneo-mention id="bob"'),
          }),
        ),
      );
    } finally {
      unmount();
      coords.mockRestore();
    }
  });

  it.each([
    ['<kaneo-mention id="user-1" label="Ada"></kaneo-mention>', "Ada"],
    ['<kaneo-mention id="user-1">Team member</kaneo-mention>', "Team member"],
  ])(
    "keeps a stored mention when editing the surrounding text (%s)",
    async (tag, name) => {
      const taskId = `mention-${name}`;
      mocks.tasks.set(taskId, {
        id: taskId,
        description: `Ping ${tag} about this.`,
      });
      mocks.editor = null;
      mocks.save.mockClear();
      const { container, unmount } = render(
        <TaskDescription taskId={taskId} />,
      );
      await waitFor(() => expect(mocks.editor?.isDestroyed).toBe(false));
      await new Promise(requestAnimationFrame);
      expect(container.querySelector(".kaneo-mention")?.textContent).toBe(
        `@${name}`,
      );
      act(() => {
        mocks.editor!.commands.insertContent("!");
      });
      await waitFor(() =>
        expect(mocks.save.mock.calls.at(-1)?.[0].description).toContain(
          `<kaneo-mention id="user-1" label="${name}"></kaneo-mention>`,
        ),
      );
      unmount();
    },
  );

  it("pastes Markdown after a language change recreates the editor (#2037)", async () => {
    const taskId = "markdown-recreated-task";
    mocks.editor = null;
    mocks.save.mockClear();
    mocks.tasks.set(taskId, { id: taskId, description: "" });
    const { rerender } = render(<TaskDescription taskId={taskId} />);
    await waitFor(() => expect(mocks.editor?.isDestroyed).toBe(false));
    const firstEditor = mocks.editor!;
    const originalT = mocks.t;

    try {
      mocks.t = (key: string) => key;
      rerender(<TaskDescription taskId={taskId} />);
      await waitFor(() => {
        expect(mocks.editor).not.toBe(firstEditor);
        expect(mocks.editor?.isDestroyed).toBe(false);
      });
      expect(firstEditor.isDestroyed).toBe(true);

      fireEvent.paste(mocks.editor!.view.dom, {
        clipboardData: {
          files: [],
          getData: (type: string) =>
            type === "text/plain" ? "Status\n---\n22/tcp ALLOW Anywhere" : "",
        },
      });

      expect(mocks.editor!.getHTML()).toContain("<h2>Status</h2>");
      expect(mocks.editor!.getText()).toContain("22/tcp ALLOW Anywhere");
      await waitFor(() => expect(mocks.save).toHaveBeenCalled());
      expect(mocks.save.mock.calls.at(-1)![0].description).toContain(
        "22/tcp ALLOW Anywhere",
      );
    } finally {
      mocks.t = originalT;
    }
  });

  it("uploads every file dropped at once (#2111)", async () => {
    const taskId = "multi-drop-task";
    mocks.editor = null;
    mocks.save.mockClear();
    mocks.tasks.set(taskId, { id: taskId, description: "" });
    // jsdom has no layout, so give ProseMirror a drop position and stub the
    // scroll-into-view measurement.
    const posAtCoords = vi
      .spyOn(EditorView.prototype, "posAtCoords")
      .mockReturnValue({ pos: 1, inside: -1 });
    const coordsAtPos = vi
      .spyOn(EditorView.prototype, "coordsAtPos")
      .mockReturnValue({ left: 0, right: 0, top: 0, bottom: 0 });
    const uploadMock = vi.mocked(uploadTaskImage);
    uploadMock.mockReset();
    uploadMock.mockImplementation(async ({ file }) => ({
      url: `/api/asset/${file.name}`,
      alt: file.name,
      filename: file.name,
      kind: "image" as const,
      mimeType: file.type,
      size: file.size,
    }));
    vi.mocked(toast.success).mockClear();
    try {
      const { unmount } = render(<TaskDescription taskId={taskId} />);
      await waitFor(() => expect(mocks.editor?.isDestroyed).toBe(false));
      const editor = mocks.editor!;

      const files = ["first.png", "second.png"].map(
        (name) => new File(["bytes"], name, { type: "image/png" }),
      );
      fireEvent.drop(editor.view.dom, {
        dataTransfer: { files, getData: () => "" },
      });

      await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));
      expect(uploadMock).toHaveBeenCalledTimes(2);
      expect(editor.getHTML()).toContain("/api/asset/first.png");
      expect(editor.getHTML()).toContain("/api/asset/second.png");
      // Let the debounced save land before the next test clears its mock.
      await waitFor(() =>
        expect(mocks.save.mock.calls.at(-1)?.[0].description).toContain(
          "second.png",
        ),
      );
      unmount();
    } finally {
      posAtCoords.mockRestore();
      coordsAtPos.mockRestore();
    }
  });

  it("preserves bold Markdown when pasting, saving and reopening a checklist (#1779)", async () => {
    mocks.save.mockClear();
    mocks.tasks.set("markdown-task", { id: "markdown-task", description: "" });
    const { container, unmount } = render(
      <TaskDescription taskId="markdown-task" />,
    );
    await waitFor(() =>
      expect(
        container.querySelector('[contenteditable="true"]'),
      ).not.toBeNull(),
    );
    await new Promise(requestAnimationFrame);
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    if (!editable) throw new Error("Editor missing");
    fireEvent.paste(editable, {
      clipboardData: {
        files: [],
        getData: (type: string) =>
          type === "text/plain"
            ? "- [ ] **Provide a staff-only interface.**"
            : "",
      },
    });
    await waitFor(() => expect(mocks.save).toHaveBeenCalled());
    const saved = mocks.save.mock.calls[0][0].description;
    expect(saved).toContain("**Provide a staff-only interface.**");
    expect(saved).not.toContain("\\*");
    expect(container.querySelector("strong")?.textContent).toBe(
      "Provide a staff-only interface.",
    );
    unmount();
    mocks.tasks.set("markdown-task", {
      id: "markdown-task",
      description: saved,
    });
    const reopened = render(<TaskDescription taskId="markdown-task" />);
    await waitFor(() =>
      expect(reopened.container.querySelector("strong")?.textContent).toBe(
        "Provide a staff-only interface.",
      ),
    );
    reopened.unmount();
  });

  it("preserves blank paragraphs when editing, saving and reopening (#2017)", async () => {
    const taskId = "blank-paragraphs-task";
    let description = "First\n\n\n\nSecond\n\n\n\n\n\nThird\n\n\n\n";

    for (let cycle = 0; cycle < 4; cycle++) {
      mocks.save.mockClear();
      mocks.save.mockResolvedValue(undefined);
      mocks.tasks.set(taskId, { id: taskId, description });
      const { container, unmount } = render(
        <TaskDescription taskId={taskId} />,
      );
      await waitFor(() =>
        expect(
          container.querySelector('[contenteditable="true"]'),
        ).not.toBeNull(),
      );
      await new Promise(requestAnimationFrame);
      const editable = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      )!;
      const paragraphs = Array.from(editable.querySelectorAll("p"));
      expect(
        paragraphs.map((paragraph) =>
          paragraph.textContent?.replace(/\u00a0/g, ""),
        ),
      ).toEqual([
        `${"!".repeat(cycle)}First`,
        "",
        "Second",
        "",
        "",
        "Third",
        "",
        "",
      ]);

      if (cycle === 3) {
        unmount();
        break;
      }

      // Make a real editor change so both hydration and saving are exercised.
      mocks.editor!.commands.insertContent("!");
      await waitFor(() => expect(mocks.save).toHaveBeenCalled());
      const saved = mocks.save.mock.calls.at(-1)![0].description as string;
      unmount();
      description = saved;
    }
  });

  it("renders the parent description when navigating from a subtask (#1580)", async () => {
    mocks.tasks.set("child-task", {
      id: "child-task",
      description: "child body",
    });
    mocks.tasks.set("parent-task", {
      id: "parent-task",
      description: "parent body",
    });

    const { container, rerender } = render(
      <TaskDescription taskId="child-task" />,
    );

    await waitFor(() => {
      expect(container.textContent).toContain("child body");
    });

    // The "Subtask of X" backlink: the same component instance is handed a
    // different task id. Before #1580 was fixed this destroyed the editor and
    // the hydration effect then read `commands` off the destroyed instance.
    rerender(<TaskDescription taskId="parent-task" />);

    await waitFor(() => {
      expect(container.textContent).toContain("parent body");
    });
    expect(container.textContent).not.toContain("child body");
  });

  it("does not let undo pull the previous task's description back (#1580)", async () => {
    mocks.tasks.set("child-task", {
      id: "child-task",
      description: "child body",
    });
    mocks.tasks.set("parent-task", {
      id: "parent-task",
      description: "parent body",
    });

    const { container, rerender } = render(
      <TaskDescription taskId="child-task" />,
    );
    await waitFor(() => {
      expect(container.textContent).toContain("child body");
    });

    rerender(<TaskDescription taskId="parent-task" />);
    await waitFor(() => {
      expect(container.textContent).toContain("parent body");
    });

    // The editor now survives the task switch, so its undo stack would still
    // hold the previous task's document unless hydration is kept out of the
    // history. Undoing into it would also schedule a save of the child's
    // markdown against the parent's id.
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    expect(editable).not.toBeNull();
    fireEvent.keyDown(editable as HTMLElement, {
      key: "z",
      code: "KeyZ",
      ctrlKey: true,
    });

    expect(container.textContent).toContain("parent body");
    expect(container.textContent).not.toContain("child body");
  });
  // A full-width transparent popup swallows clicks beside a small image (#2174).
  it("shrinks the image preview popup to the image (#2174)", async () => {
    mocks.tasks.set("image-task", {
      id: "image-task",
      description: "![shot](https://example.com/shot.png)",
    });

    const { container } = render(<TaskDescription taskId="image-task" />);
    const image = await waitFor(() => {
      const found = container.querySelector("img.kaneo-editor-image");
      expect(found).not.toBeNull();
      return found as HTMLImageElement;
    });

    fireEvent.click(image);

    const popup = await waitFor(() => {
      const found = document.querySelector('[data-slot="dialog-popup"]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    expect(popup.className).toContain("w-auto");
    expect(popup.className).not.toContain("w-full");
  });

  it("shows upload placeholders on multi-file paste, preserves order, and emits zero TextSelection warnings", async () => {
    const taskId = "multi-paste-placeholder-task";
    mocks.editor = null;
    mocks.save.mockClear();
    mocks.tasks.set(taskId, { id: taskId, description: "Intro" });

    const coordsAtPos = vi
      .spyOn(EditorView.prototype, "coordsAtPos")
      .mockReturnValue({ left: 0, right: 0, top: 0, bottom: 0 });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => {
        const url = `blob:desc-preview-${createdUrls.length + 1}`;
        createdUrls.push(url);
        return url;
      });
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation((url) => {
        revokedUrls.push(url);
      });

    const resolvers: Array<() => void> = [];
    const uploadMock = vi.mocked(uploadTaskImage);
    uploadMock.mockReset();
    uploadMock.mockImplementation(
      ({ file }) =>
        new Promise((resolve) => {
          resolvers.push(() =>
            resolve({
              url: `/api/asset/${file.name}`,
              alt: file.name,
              filename: file.name,
              kind: "image" as const,
              mimeType: file.type,
              size: file.size,
            }),
          );
        }),
    );

    try {
      const { container, unmount } = render(
        <TaskDescription taskId={taskId} />,
      );
      await waitFor(() => expect(mocks.editor?.isDestroyed).toBe(false));
      await new Promise(requestAnimationFrame);
      const editor = mocks.editor!;
      editor.commands.setTextSelection(6);

      const files = ["one.png", "two.png"].map(
        (name) => new File(["bytes"], name, { type: "image/png" }),
      );
      fireEvent.paste(editor.view.dom, {
        clipboardData: { files, getData: () => "" },
      });

      expect(uploadMock).toHaveBeenCalledTimes(2);
      expect(
        container.querySelectorAll(".kaneo-upload-placeholder.is-image").length,
      ).toBe(2);
      expect(editor.getMarkdown()).not.toContain("blob:");

      await act(async () => {
        resolvers[0]?.();
      });
      await act(async () => {
        resolvers[1]?.();
      });

      expect(
        container.querySelectorAll(".kaneo-upload-placeholder").length,
      ).toBe(0);
      expect(revokedUrls).toEqual(createdUrls);

      const html = editor.getHTML();
      const firstIndex = html.indexOf("/api/asset/one.png");
      const secondIndex = html.indexOf("/api/asset/two.png");
      expect(firstIndex).toBeGreaterThan(-1);
      expect(secondIndex).toBeGreaterThan(firstIndex);
      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("TextSelection endpoint"),
      );

      // Verify /image slash command targets image/* on the multiple file input.
      const fileInput =
        container.querySelector<HTMLInputElement>('input[type="file"]');
      expect(fileInput?.multiple).toBe(true);
      const clickSpy = vi
        .spyOn(fileInput!, "click")
        .mockImplementation(() => {});
      try {
        act(() => {
          editor.commands.insertContent("/image");
        });
        const imageCommand = await screen.findByRole("button", {
          name: "tasks:detail.editor.slash.commands.image",
        });
        fireEvent.mouseDown(imageCommand);
        expect(clickSpy).toHaveBeenCalledOnce();
        expect(fileInput?.accept).toBe("image/*");
      } finally {
        clickSpy.mockRestore();
      }

      unmount();
    } finally {
      coordsAtPos.mockRestore();
      warnSpy.mockRestore();
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
    }
  });

  it("parses CJK-adjacent external links in task descriptions and opens them safely on click", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    mocks.tasks.set("external-links-task", {
      id: "external-links-task",
      description:
        "参考https://example.com/docs查看，以及看www.github.com/org/repo。忽略 [bad](javascript:alert(1))",
    });

    const { container, unmount } = render(
      <TaskDescription taskId="external-links-task" />,
    );
    try {
      const links = await waitFor(() => {
        const found = Array.from(container.querySelectorAll("a"));
        expect(found).toHaveLength(2);
        return found;
      });

      expect(links[0]).toHaveAttribute("href", "https://example.com/docs");
      expect(links[0]).toHaveAttribute("target", "_blank");
      expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
      expect(links[1]).toHaveAttribute(
        "href",
        "https://www.github.com/org/repo",
      );

      fireEvent.click(links[0]);
      expect(openSpy).toHaveBeenCalledWith(
        "https://example.com/docs",
        "_blank",
        "noopener,noreferrer",
      );
    } finally {
      openSpy.mockRestore();
      unmount();
    }
  });

  it("displays resolved link titles for bare URLs in descriptions without triggering saves", async () => {
    vi.mocked(getExternalLinkPreview).mockReset();
    vi.mocked(getExternalLinkPreview).mockResolvedValue({
      url: "https://example.com/smart-doc",
      title: "Smart Unfurled…",
      fullTitle: "Smart Unfurled Doc Complete Title",
      siteName: "Example",
      host: "example.com",
      faviconUrl: "https://example.com/favicon.ico",
    });
    mocks.save.mockClear();
    mocks.tasks.set("smart-link-task", {
      id: "smart-link-task",
      description: "参考 https://example.com/smart-doc",
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container, unmount } = render(
      <QueryClientProvider client={queryClient}>
        <TaskDescription taskId="smart-link-task" />
      </QueryClientProvider>,
    );

    try {
      const resolvedLink = await waitFor(() => {
        const found = container.querySelector<HTMLAnchorElement>(
          "a.kaneo-resolved-link",
        );
        expect(found).not.toBeNull();
        return found!;
      });

      expect(resolvedLink.textContent).toBe("Smart Unfurled…");
      expect(resolvedLink).toHaveAttribute(
        "href",
        "https://example.com/smart-doc",
      );
      expect(resolvedLink).toHaveAttribute(
        "title",
        "Smart Unfurled Doc Complete Title\nhttps://example.com/smart-doc",
      );
      expect(mocks.save).not.toHaveBeenCalled();
    } finally {
      unmount();
    }
  });
});
