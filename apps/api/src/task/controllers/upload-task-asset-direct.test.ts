import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  selectResult: [] as Array<{
    taskId: string;
    projectId: string;
    workspaceId: string;
  }>,
  projectResult: undefined as { id: string; workspaceId: string } | undefined,
  insertValues: vi.fn(),
  insertReturning: vi.fn(),
  putTaskAssetObject: vi.fn(),
  deleteS3Object: vi.fn(),
  isStorageConfigured: vi.fn(),
  validateTaskAssetUploadInput: vi.fn(),
  isImageContentType: vi.fn(),
}));

vi.mock("../../database", () => {
  const selectChain = {
    from: vi.fn().mockReturnThis(),
    innerJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn(async () => mocks.selectResult),
  };

  return {
    default: {
      select: vi.fn(() => selectChain),
      query: {
        projectTable: {
          findFirst: vi.fn(async () => mocks.projectResult),
        },
      },
      insert: vi.fn(() => ({
        values: (values: unknown) => {
          mocks.insertValues(values);
          return {
            returning: () => mocks.insertReturning(),
          };
        },
      })),
    },
  };
});

vi.mock("../../storage/s3", () => ({
  putTaskAssetObject: mocks.putTaskAssetObject,
  deleteS3Object: mocks.deleteS3Object,
  isStorageConfigured: mocks.isStorageConfigured,
  validateTaskAssetUploadInput: mocks.validateTaskAssetUploadInput,
  isImageContentType: mocks.isImageContentType,
}));

import {
  uploadDraftAssetDirect,
  uploadTaskAssetDirect,
} from "./upload-task-asset-direct";

describe("uploadTaskAssetDirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectResult = [
      { taskId: "task-1", projectId: "project-1", workspaceId: "ws-1" },
    ];
    mocks.projectResult = { id: "project-1", workspaceId: "ws-1" };
    mocks.isStorageConfigured.mockReturnValue(true);
    mocks.isImageContentType.mockImplementation((type: string) =>
      type.startsWith("image/"),
    );
    mocks.validateTaskAssetUploadInput.mockImplementation(
      (contentType: string, size: number) => {
        if (!contentType.trim())
          throw new Error("A valid content type is required.");
        if (!Number.isSafeInteger(size) || size <= 0) {
          throw new Error("Upload size must be a positive safe integer.");
        }
      },
    );
    mocks.putTaskAssetObject.mockResolvedValue({
      key: "workspace/ws-1/project/project-1/task/task-1/descriptions/shot.webp",
      size: 4,
      contentType: "image/webp",
    });
    mocks.deleteS3Object.mockResolvedValue(undefined);
    mocks.insertReturning.mockResolvedValue([{ id: "asset-123" }]);
  });

  it("uploads bytes directly to S3, saves asset metadata, and returns asset URL", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4])], "shot.webp", {
      type: "image/webp",
    });

    const result = await uploadTaskAssetDirect({
      taskId: "task-1",
      userId: "user-1",
      surface: "description",
      file,
    });

    expect(mocks.validateTaskAssetUploadInput).toHaveBeenCalledWith(
      "image/webp",
      4,
    );
    expect(mocks.putTaskAssetObject).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        projectId: "project-1",
        taskId: "task-1",
        surface: "description",
        filename: "shot.webp",
        contentType: "image/webp",
        size: 4,
      }),
    );
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        projectId: "project-1",
        taskId: "task-1",
        objectKey:
          "workspace/ws-1/project/project-1/task/task-1/descriptions/shot.webp",
        filename: "shot.webp",
        mimeType: "image/webp",
        size: 4,
        kind: "image",
        surface: "description",
        createdBy: "user-1",
      }),
    );
    expect(result).toEqual({
      id: "asset-123",
      url: "/api/asset/asset-123",
    });
  });

  it("uses actual arrayBuffer byteLength instead of trusting file.size", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "spoofed.png", {
      type: "image/png",
    });
    Object.defineProperty(file, "size", { value: 999_999 });

    await uploadTaskAssetDirect({
      taskId: "task-1",
      userId: "user-1",
      surface: "comment",
      file,
    });

    expect(mocks.validateTaskAssetUploadInput).toHaveBeenCalledWith(
      "image/png",
      3,
    );
    expect(mocks.putTaskAssetObject).toHaveBeenCalledWith(
      expect.objectContaining({ size: 3 }),
    );
  });

  it("throws 404 when the task does not exist", async () => {
    mocks.selectResult = [];
    const file = new File([new Uint8Array([1])], "a.png", {
      type: "image/png",
    });

    await expect(
      uploadTaskAssetDirect({
        taskId: "missing",
        userId: "user-1",
        surface: "description",
        file,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(mocks.putTaskAssetObject).not.toHaveBeenCalled();
  });

  it("throws 400 when validation rejects an empty file", async () => {
    const file = new File([], "empty.png", { type: "image/png" });

    await expect(
      uploadTaskAssetDirect({
        taskId: "task-1",
        userId: "user-1",
        surface: "description",
        file,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(mocks.putTaskAssetObject).not.toHaveBeenCalled();
  });

  it("throws 503 when storage is not configured", async () => {
    mocks.isStorageConfigured.mockReturnValue(false);
    const file = new File([new Uint8Array([1, 2])], "a.png", {
      type: "image/png",
    });

    await expect(
      uploadTaskAssetDirect({
        taskId: "task-1",
        userId: "user-1",
        surface: "description",
        file,
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(mocks.putTaskAssetObject).not.toHaveBeenCalled();
  });

  it("cleans up the uploaded S3 object when database insert fails", async () => {
    mocks.insertReturning.mockRejectedValueOnce(
      new Error("db connection lost"),
    );
    const file = new File([new Uint8Array([1, 2, 3, 4])], "shot.webp", {
      type: "image/webp",
    });

    await expect(
      uploadTaskAssetDirect({
        taskId: "task-1",
        userId: "user-1",
        surface: "description",
        file,
      }),
    ).rejects.toThrow("db connection lost");

    expect(mocks.deleteS3Object).toHaveBeenCalledWith(
      "workspace/ws-1/project/project-1/task/task-1/descriptions/shot.webp",
    );
  });
});

describe("uploadDraftAssetDirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.projectResult = { id: "project-1", workspaceId: "ws-1" };
    mocks.isStorageConfigured.mockReturnValue(true);
    mocks.isImageContentType.mockImplementation((type: string) =>
      type.startsWith("image/"),
    );
    mocks.validateTaskAssetUploadInput.mockImplementation(() => {});
    mocks.putTaskAssetObject.mockResolvedValue({
      key: "workspace/ws-1/project/project-1/task/draft-user-1/descriptions/draft.png",
      size: 5,
      contentType: "image/png",
    });
    mocks.deleteS3Object.mockResolvedValue(undefined);
    mocks.insertReturning.mockResolvedValue([{ id: "draft-asset-1" }]);
  });

  it("uploads draft asset directly and stores taskId=null with surface=draft", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4, 5])], "draft.png", {
      type: "image/png",
    });

    const result = await uploadDraftAssetDirect({
      projectId: "project-1",
      userId: "user-1",
      file,
      apiBaseUrl: "https://nook.neight.site/api",
    });

    expect(mocks.putTaskAssetObject).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        projectId: "project-1",
        taskId: "draft-user-1",
        surface: "description",
        size: 5,
      }),
    );
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "ws-1",
        projectId: "project-1",
        taskId: null,
        surface: "draft",
        createdBy: "user-1",
        kind: "image",
      }),
    );
    expect(result).toEqual({
      id: "draft-asset-1",
      url: "https://nook.neight.site/api/asset/draft-asset-1",
    });
  });

  it("throws 404 when the project does not exist", async () => {
    mocks.projectResult = undefined;
    const file = new File([new Uint8Array([1])], "draft.png", {
      type: "image/png",
    });

    const error = await uploadDraftAssetDirect({
      projectId: "missing",
      userId: "user-1",
      file,
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(HTTPException);
    expect((error as HTTPException).status).toBe(404);
    expect(mocks.putTaskAssetObject).not.toHaveBeenCalled();
  });

  it("cleans up the S3 object when draft DB insert fails", async () => {
    mocks.insertReturning.mockRejectedValueOnce(new Error("insert failed"));
    const file = new File([new Uint8Array([1, 2, 3, 4, 5])], "draft.png", {
      type: "image/png",
    });

    await expect(
      uploadDraftAssetDirect({
        projectId: "project-1",
        userId: "user-1",
        file,
      }),
    ).rejects.toThrow("insert failed");

    expect(mocks.deleteS3Object).toHaveBeenCalledWith(
      "workspace/ws-1/project/project-1/task/draft-user-1/descriptions/draft.png",
    );
  });
});
