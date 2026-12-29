import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Extension } from "@tiptap/core";
import TaskItem from "@tiptap/extension-task-item";
import { EditorView } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { toast } from "@/lib/toast";
import { uploadTaskImage } from "@/lib/upload-task-image";
import CommentEditor from "./comment-editor";

const mocks = vi.hoisted(() => ({
  t: (key: string) => key,
  editors: [] as unknown[],
}));

vi.mock("@tiptap/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      if (editor && !mocks.editors.includes(editor)) mocks.editors.push(editor);
      return editor;
    },
  };
});

function inert(name: string) {
  return Extension.create({ name });
}

vi.mock("@/components/task/extensions/shiki-code-block", () => ({
  ShikiCodeBlock: inert("shikiCodeBlockStub"),
}));
vi.mock("@/components/task/extensions/mermaid-block", () => ({
  MermaidBlock: inert("mermaidBlockStub"),
}));
vi.mock("@/components/task/extensions/embed-block", () => ({
  EmbedBlock: inert("embedBlockStub"),
}));
vi.mock("@/components/task/extensions/attachment-card", () => ({
  AttachmentCard: inert("attachmentCardStub"),
}));
vi.mock("@/components/task/extensions/kaneo-issue-link", () => ({
  KaneoIssueLink: inert("kaneoIssueLinkStub"),
}));
vi.mock("@/components/task/extensions/mention-suggestion", () => ({
  MentionSuggestion: inert("mentionSuggestionStub"),
}));
vi.mock("@/components/task/extensions/task-item-with-checkbox", () => ({
  TaskItemWithCheckbox: TaskItem,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mocks.t }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({
    useGetActiveWorkspaceUsers: () => ({ data: undefined }),
  }),
);
vi.mock("@/hooks/queries/workspace-users/use-get-project-members", () => ({
  default: () => ({ data: undefined }),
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
vi.mock("@/lib/shiki-highlighter", () => ({
  getSharedShikiHighlighter: () => new Promise(() => {}),
}));

const uploadMock = vi.mocked(uploadTaskImage);
const toastError = vi.mocked(toast.error);

const asset = {
  url: "/api/asset/asset-9",
  alt: "paste",
  filename: "paste.png",
  kind: "image" as const,
  mimeType: "image/png",
  size: 18,
};

function latestEditor() {
  return mocks.editors[mocks.editors.length - 1] as Editor;
}

function pasteFile(editor: Editor) {
  const file = new File(["fake-image-bytes"], "paste.png", {
    type: "image/png",
  });
  fireEvent.paste(editor.view.dom, {
    clipboardData: { files: [file], getData: () => "" },
  });
}

function deferredUpload() {
  let resolveUpload!: (value: typeof asset) => void;
  uploadMock.mockImplementation(
    () =>
      new Promise<typeof asset>((resolve) => {
        resolveUpload = resolve;
      }),
  );
  return () => resolveUpload(asset);
}

// jsdom has no layout, so ProseMirror cannot compute coordinates when a
// command scrolls the selection into view. Browsers are unaffected.
beforeAll(() => {
  vi.spyOn(EditorView.prototype, "coordsAtPos").mockReturnValue({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  });
});

afterEach(cleanup);

beforeEach(() => {
  mocks.editors.length = 0;
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.dismiss).mockClear();
  uploadMock.mockReset();
});

describe("CommentEditor image upload insertion", () => {
  it("inserts into the current editor when it is recreated mid-upload", async () => {
    const resolveUpload = deferredUpload();
    const onChange = vi.fn();

    const editorProps = {
      value: "",
      onChange,
      taskId: "task-1",
      placeholder: "first",
    };
    const { rerender } = render(<CommentEditor {...editorProps} />);
    await waitFor(() => expect(latestEditor()).toBeDefined());

    const firstEditor = latestEditor();
    pasteFile(firstEditor);
    await act(async () => {});
    expect(uploadMock).toHaveBeenCalledTimes(1);

    // Simulate the editor being recreated while the upload is in flight: a
    // changed placeholder flows into the useEditor dependencies.
    rerender(<CommentEditor {...editorProps} placeholder="second" />);
    const currentEditor = latestEditor();
    expect(currentEditor).not.toBe(firstEditor);
    expect(firstEditor.isDestroyed).toBe(true);

    await act(async () => {
      resolveUpload();
    });

    expect(currentEditor.getHTML()).toContain("/api/asset/asset-9");
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain(
      "activity:comment.editor.imageUploaded",
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.stringContaining("/api/asset/asset-9"),
    );
  });

  it("does not insert into a replacement editor for another task", async () => {
    const resolveUpload = deferredUpload();
    const props = {
      value: "",
      onChange: () => {},
      taskId: "task-1",
      placeholder: "first",
    };
    const { rerender } = render(<CommentEditor {...props} />);
    await waitFor(() => expect(latestEditor()).toBeDefined());

    const firstEditor = latestEditor();
    pasteFile(firstEditor);
    await act(async () => {});

    rerender(<CommentEditor {...props} taskId="task-2" placeholder="second" />);
    const currentEditor = latestEditor();
    expect(currentEditor).not.toBe(firstEditor);

    await act(async () => resolveUpload());

    expect(currentEditor.getHTML()).not.toContain("/api/asset/asset-9");
    expect(toastError).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("does not insert an ensured draft upload into another task", async () => {
    const resolveUpload = deferredUpload();
    const props = {
      value: "",
      onChange: () => {},
      ensureTaskId: () => Promise.resolve("task-1"),
      placeholder: "first",
    };
    const { rerender } = render(<CommentEditor {...props} />);
    await waitFor(() => expect(latestEditor()).toBeDefined());

    const firstEditor = latestEditor();
    pasteFile(firstEditor);
    await waitFor(() => expect(uploadMock).toHaveBeenCalled());

    rerender(<CommentEditor {...props} taskId="task-2" placeholder="second" />);
    const currentEditor = latestEditor();
    expect(currentEditor).not.toBe(firstEditor);

    await act(async () => resolveUpload());

    expect(currentEditor.getHTML()).not.toContain("/api/asset/asset-9");
    expect(toastError).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("reports an error when no live editor remains on the active task", async () => {
    const resolveUpload = deferredUpload();
    render(<CommentEditor value="" onChange={() => {}} taskId="task-1" />);
    await waitFor(() => expect(latestEditor()).toBeDefined());

    const editor = latestEditor();
    pasteFile(editor);
    await waitFor(() => expect(uploadMock).toHaveBeenCalledOnce());
    // The upload finishes before a replacement editor is available.
    act(() => editor.destroy());
    await act(async () => resolveUpload());

    expect(toastError).toHaveBeenCalledWith(
      "activity:comment.editor.failedToUploadFile",
    );
    expect(toast.dismiss).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("quietly cancels an upload after the editor surface unmounts", async () => {
    const resolveUpload = deferredUpload();
    const onChange = vi.fn();
    const { unmount } = render(
      <CommentEditor value="" onChange={onChange} taskId="task-1" />,
    );
    await waitFor(() => expect(latestEditor()).toBeDefined());
    pasteFile(latestEditor());
    await waitFor(() => expect(uploadMock).toHaveBeenCalledOnce());
    onChange.mockClear();

    unmount();
    await act(async () => resolveUpload());

    expect(toast.dismiss).toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("uploads every file dropped at once (#2111)", async () => {
    // jsdom has no layout, so give ProseMirror a drop position.
    const posAtCoords = vi
      .spyOn(EditorView.prototype, "posAtCoords")
      .mockReturnValue({ pos: 1, inside: -1 });
    let finish!: () => void;
    const uploads = new Promise<void>((resolve) => {
      finish = resolve;
    });
    uploadMock.mockImplementation(async ({ file }) => {
      await uploads;
      return {
        ...asset,
        url: `/api/asset/${file.name}`,
        filename: file.name,
      };
    });
    try {
      render(<CommentEditor value="" onChange={() => {}} taskId="task-1" />);
      await waitFor(() => expect(latestEditor()).toBeDefined());
      const editor = latestEditor();

      const files = ["first.png", "second.png"].map(
        (name) => new File(["bytes"], name, { type: "image/png" }),
      );
      fireEvent.drop(editor.view.dom, {
        dataTransfer: { files, getData: () => "" },
      });

      expect(uploadMock).toHaveBeenCalledTimes(2);
      await act(async () => finish());
      expect(toast.dismiss).toHaveBeenCalledTimes(2);
      expect(toast.success).not.toHaveBeenCalled();
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent("first.png");
      expect(status).toHaveTextContent("second.png");
      expect(editor.getHTML()).toContain("/api/asset/first.png");
      expect(editor.getHTML()).toContain("/api/asset/second.png");
    } finally {
      posAtCoords.mockRestore();
    }
  });

  it("reports an error when the insert command does not execute", async () => {
    const resolveUpload = deferredUpload();
    render(<CommentEditor value="" onChange={() => {}} taskId="task-1" />);
    await waitFor(() => expect(latestEditor()).toBeDefined());

    const editor = latestEditor();
    const chain = editor.chain();
    vi.spyOn(chain, "run").mockReturnValue(false);
    vi.spyOn(editor, "chain").mockReturnValue(chain);

    pasteFile(editor);
    await act(async () => {});
    await act(async () => resolveUpload());

    expect(toastError).toHaveBeenCalledWith(
      "activity:comment.editor.failedToUploadFile",
    );
  });

  it("shows inline upload placeholders for multi-file paste, preserves order, renders resizable controls, and emits zero TextSelection warnings", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => {
        const url = `blob:comment-preview-${createdUrls.length + 1}`;
        createdUrls.push(url);
        return url;
      });
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation((url) => {
        revokedUrls.push(url);
      });

    const resolvers: Array<() => void> = [];
    uploadMock.mockImplementation(
      ({ file }) =>
        new Promise((resolve) => {
          resolvers.push(() =>
            resolve({
              ...asset,
              url: `/api/asset/${file.name}`,
              alt: file.name,
              filename: file.name,
            }),
          );
        }),
    );

    try {
      const { container } = render(
        <CommentEditor value="" onChange={() => {}} taskId="task-1" />,
      );
      await waitFor(() => expect(latestEditor()).toBeDefined());
      const editor = latestEditor();

      const files = ["first.png", "second.png"].map(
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
      const firstIndex = html.indexOf("/api/asset/first.png");
      const secondIndex = html.indexOf("/api/asset/second.png");
      expect(firstIndex).toBeGreaterThan(-1);
      expect(secondIndex).toBeGreaterThan(firstIndex);

      // ResizableImage controls including delete button are active in CommentEditor.
      expect(
        await screen.findAllByRole("button", {
          name: "tasks:detail.editor.image.delete",
        }),
      ).toHaveLength(2);

      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("TextSelection endpoint"),
      );
    } finally {
      warnSpy.mockRestore();
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
    }
  });

  it("supports multi-file selection and sets image accept via /image slash command", async () => {
    uploadMock.mockImplementation(async ({ file }) => ({
      ...asset,
      url: `/api/asset/${file.name}`,
      alt: file.name,
      filename: file.name,
    }));

    const { container } = render(
      <CommentEditor value="" onChange={() => {}} taskId="task-1" />,
    );
    await waitFor(() => expect(latestEditor()).toBeDefined());
    const editor = latestEditor();

    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(fileInput).not.toBeNull();
    expect(fileInput?.multiple).toBe(true);

    const clickSpy = vi.spyOn(fileInput!, "click").mockImplementation(() => {});
    try {
      act(() => {
        editor.commands.insertContent("/image");
      });

      const imageItem = await screen.findByRole("button", {
        name: "activity:comment.editor.slashImage",
      });
      fireEvent.mouseDown(imageItem);

      expect(clickSpy).toHaveBeenCalledOnce();
      expect(fileInput?.accept).toBe("image/*");

      const selectedFiles = ["a.png", "b.png"].map(
        (name) => new File(["img"], name, { type: "image/png" }),
      );
      fireEvent.change(fileInput!, { target: { files: selectedFiles } });

      await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(2));
      await waitFor(() => {
        const html = editor.getHTML();
        expect(html).toContain("/api/asset/a.png");
        expect(html).toContain("/api/asset/b.png");
      });
    } finally {
      clickSpy.mockRestore();
    }
  });
});

describe("CommentEditor strip attachment layout", () => {
  it("stages pasted images in the 64x64 strip without injecting inline images, emits combined markdown, and clears on value reset", async () => {
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => {
        const url = `blob:strip-preview-${createdUrls.length + 1}`;
        createdUrls.push(url);
        return url;
      });
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation((url) => {
        revokedUrls.push(url);
      });

    const resolveUpload = deferredUpload();
    const emitted: string[] = [];

    function ControlledStripEditor() {
      const [value, setValue] = useState("");
      return (
        <div>
          <CommentEditor
            value={value}
            onChange={(next) => {
              emitted.push(next);
              setValue(next);
            }}
            taskId="task-1"
            attachmentLayout="strip"
          />
          <button type="button" onClick={() => setValue("")}>
            reset-editor
          </button>
          <output data-testid="controlled-value">{value}</output>
        </div>
      );
    }

    try {
      const { container } = render(<ControlledStripEditor />);
      await waitFor(() => expect(latestEditor()).toBeDefined());
      const editor = latestEditor();

      act(() => {
        editor.commands.insertContent("See attached");
      });
      expect(screen.getByTestId("controlled-value").textContent).toBe(
        "See attached",
      );

      pasteFile(editor);

      // Immediately shows a 64x64 tile in the strip while uploading and never touches ProseMirror.
      const strip = container.querySelector(
        '[data-slot="composer-attachment-strip"]',
      );
      expect(strip).not.toBeNull();
      const tile = strip?.querySelector<HTMLElement>("[data-attachment-id]");
      expect(tile?.className).toContain("h-16");
      expect(tile?.className).toContain("w-16");
      expect(tile?.dataset.attachmentStatus).toBe("uploading");
      expect(editor.view.dom.querySelector("img")).toBeNull();
      expect(
        container.querySelectorAll(".kaneo-upload-placeholder").length,
      ).toBe(0);

      await act(async () => {
        resolveUpload();
      });

      expect(screen.getByTestId("controlled-value").textContent).toBe(
        "See attached\n\n![paste](/api/asset/asset-9)",
      );
      expect(emitted.at(-1)).toBe(
        "See attached\n\n![paste](/api/asset/asset-9)",
      );
      // Controlled value update must NOT inject the image markdown into ProseMirror.
      expect(editor.view.dom.querySelector("img")).toBeNull();
      expect(editor.getText()).toBe("See attached");

      // Local blob preview stays mounted after upload completion (zero flicker).
      const stripImg = strip?.querySelector<HTMLImageElement>("img");
      expect(stripImg?.getAttribute("src")).toBe("blob:strip-preview-1");
      expect(revokedUrls).toEqual([]);

      // Resetting controlled value to "" clears both prose and strip and revokes blob URLs.
      fireEvent.click(screen.getByRole("button", { name: "reset-editor" }));

      await waitFor(() =>
        expect(
          container.querySelector('[data-slot="composer-attachment-strip"]'),
        ).toBeNull(),
      );
      expect(editor.getText()).toBe("");
      expect(revokedUrls).toEqual(createdUrls);
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
    }
  });

  it("supports removing an attachment and retrying a failed upload in strip mode", async () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:retry-preview");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    uploadMock
      .mockRejectedValueOnce(new Error("Upload failed"))
      .mockResolvedValueOnce(asset);

    const onChange = vi.fn();

    try {
      const { container } = render(
        <CommentEditor
          value=""
          onChange={onChange}
          taskId="task-1"
          attachmentLayout="strip"
        />,
      );
      await waitFor(() => expect(latestEditor()).toBeDefined());
      const editor = latestEditor();

      pasteFile(editor);

      const retryButton = await screen.findByRole("button", {
        name: "activity:comment.editor.retryUpload",
      });
      expect(retryButton).toHaveAttribute("title", "Upload failed");
      expect(toastError).toHaveBeenCalledWith("Upload failed");

      fireEvent.click(retryButton);

      await waitFor(() =>
        expect(onChange).toHaveBeenLastCalledWith(
          "![paste](/api/asset/asset-9)",
        ),
      );

      const removeButton = screen.getByRole("button", {
        name: "activity:comment.editor.removeAttachment",
      });
      fireEvent.click(removeButton);

      expect(
        container.querySelector('[data-slot="composer-attachment-strip"]'),
      ).toBeNull();
      expect(onChange).toHaveBeenLastCalledWith("");
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:retry-preview");
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
    }
  });
});
