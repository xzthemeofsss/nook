import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { uploadDraftAsset } from "./upload-draft-asset";

const mocks = vi.hoisted(() => ({
  stagePost: vi.fn(),
  finalizePost: vi.fn(),
}));

vi.mock("@kaneo/libs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@kaneo/libs")>();
  return {
    ...actual,
    client: {
      task: {
        "draft-upload": {
          ":projectId": {
            $post: mocks.stagePost,
            finalize: {
              $post: mocks.finalizePost,
            },
          },
        },
      },
    },
  };
});

describe("uploadDraftAsset", () => {
  beforeEach(() => {
    mocks.stagePost.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        key: "draft/key.png",
        uploadUrl: "https://storage.example/upload",
        headers: { "Content-Type": "image/png" },
      }),
    });
    mocks.finalizePost.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        id: "draft-fallback-1",
        url: "https://nook.neight.site/api/asset/draft-fallback-1",
      }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uploads draft assets in a single 1-RTT direct POST", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        id: "draft-direct-1",
        url: "https://nook.neight.site/api/asset/draft-direct-1",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["img"], "draft-shot.png", { type: "image/png" });
    const asset = await uploadDraftAsset("proj-1", file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(requestUrl).toMatch(/\/api\/task\/draft-upload\/proj-1\/direct$/);
    expect(requestInit.method).toBe("POST");
    expect(requestInit.credentials).toBe("include");
    expect(requestInit.body).toBeInstanceOf(FormData);
    expect(mocks.stagePost).not.toHaveBeenCalled();
    expect(mocks.finalizePost).not.toHaveBeenCalled();
    expect(asset).toEqual({
      id: "draft-direct-1",
      url: "https://nook.neight.site/api/asset/draft-direct-1",
      alt: "draft shot",
      filename: "draft-shot.png",
      kind: "image",
      mimeType: "image/png",
      size: file.size,
    });
  });

  it("falls back to the 3-step staged upload flow on 404", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["img"], "fallback.png", { type: "image/png" });
    const asset = await uploadDraftAsset("proj-1", file);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mocks.stagePost).toHaveBeenCalledTimes(1);
    expect(mocks.finalizePost).toHaveBeenCalledTimes(1);
    expect(asset.id).toBe("draft-fallback-1");
    expect(asset.url).toBe(
      "https://nook.neight.site/api/asset/draft-fallback-1",
    );
  });
});
