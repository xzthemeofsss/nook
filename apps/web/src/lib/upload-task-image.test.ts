import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { uploadTaskImage } from "./upload-task-image";

const mocks = vi.hoisted(() => ({
  createImageUpload: vi.fn(),
  finalizeImageUpload: vi.fn(),
}));

vi.mock("@/fetchers/task/create-image-upload", () => ({
  default: mocks.createImageUpload,
  finalizeImageUpload: mocks.finalizeImageUpload,
}));

describe("uploadTaskImage", () => {
  beforeEach(() => {
    mocks.createImageUpload.mockResolvedValue({
      key: "task/file.conf",
      uploadUrl: "https://storage.example/upload",
      headers: {},
    });
    mocks.finalizeImageUpload.mockResolvedValue({
      url: "https://storage.example/file.conf",
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses a generic content type when the browser cannot detect one", async () => {
    const file = new File(["server config"], "server.conf");

    const asset = await uploadTaskImage({
      taskId: "task-1",
      surface: "comment",
      file,
    });

    expect(file.type).toBe("");
    expect(mocks.createImageUpload).toHaveBeenCalledWith(
      expect.objectContaining({ contentType: "application/octet-stream" }),
    );
    expect(mocks.finalizeImageUpload).toHaveBeenCalledWith(
      expect.objectContaining({ contentType: "application/octet-stream" }),
    );
    expect(asset.mimeType).toBe("application/octet-stream");
    expect(asset.kind).toBe("attachment");
  });

  it("preserves a browser-provided content type", async () => {
    const file = new File(["image"], "image.png", { type: "image/png" });

    const asset = await uploadTaskImage({
      taskId: "task-1",
      surface: "description",
      file,
    });

    expect(mocks.createImageUpload).toHaveBeenCalledWith(
      expect.objectContaining({ contentType: "image/png" }),
    );
    expect(mocks.finalizeImageUpload).toHaveBeenCalledWith(
      expect.objectContaining({ contentType: "image/png" }),
    );
    expect(asset.mimeType).toBe("image/png");
    expect(asset.kind).toBe("image");
  });

  it("uploads in a single 1-RTT direct POST when the direct endpoint succeeds", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        id: "asset-direct-1",
        url: "https://nook.neight.site/api/asset/asset-direct-1",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["image-bytes"], "diagram.png", {
      type: "image/png",
    });

    const asset = await uploadTaskImage({
      taskId: "task-1",
      surface: "comment",
      file,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(requestUrl).toMatch(/\/api\/task\/image-upload\/task-1\/direct$/);
    expect(requestInit.method).toBe("POST");
    expect(requestInit.credentials).toBe("include");
    expect(requestInit.body).toBeInstanceOf(FormData);
    const formData = requestInit.body as FormData;
    expect(formData.get("surface")).toBe("comment");
    expect(formData.get("file")).toBeInstanceOf(File);

    expect(mocks.createImageUpload).not.toHaveBeenCalled();
    expect(mocks.finalizeImageUpload).not.toHaveBeenCalled();
    expect(asset).toEqual({
      url: "https://nook.neight.site/api/asset/asset-direct-1",
      alt: "diagram",
      filename: "diagram.png",
      kind: "image",
      mimeType: "image/png",
      size: file.size,
    });
  });

  it("falls back to the 3-step presigned upload flow when the direct endpoint returns 404", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["image"], "fallback.png", { type: "image/png" });

    const asset = await uploadTaskImage({
      taskId: "task-1",
      surface: "description",
      file,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mocks.createImageUpload).toHaveBeenCalledTimes(1);
    expect(mocks.finalizeImageUpload).toHaveBeenCalledTimes(1);
    expect(asset.url).toBe("https://storage.example/file.conf");
  });

  it("surfaces real errors from the direct upload endpoint without falling back", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 413,
      text: vi
        .fn()
        .mockResolvedValue(JSON.stringify({ message: "Upload too large" })),
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["image"], "huge.png", { type: "image/png" });

    await expect(
      uploadTaskImage({
        taskId: "task-1",
        surface: "description",
        file,
      }),
    ).rejects.toThrow("Upload too large");

    expect(mocks.createImageUpload).not.toHaveBeenCalled();
    expect(mocks.finalizeImageUpload).not.toHaveBeenCalled();
  });
});
