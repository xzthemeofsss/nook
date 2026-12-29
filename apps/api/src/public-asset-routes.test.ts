import { OpenAPIHono } from "@hono/zod-openapi";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ApiEnvironment } from "./api-environment";

const mocks = vi.hoisted(() => ({
  assetRow: undefined as
    | {
        id: string;
        objectKey: string;
        mimeType: string;
        filename: string;
        surface: string;
        createdBy: string | null;
        workspaceId: string;
        projectId: string;
        isPublic: boolean;
        workspaceArchived: boolean;
      }
    | undefined,
  getPrivateObject: vi.fn(),
  authorizeAssetAccess: vi.fn(),
  isPublicAsset: vi.fn(),
}));

vi.mock("./database", () => {
  const selectChain = {
    from: vi.fn().mockReturnThis(),
    innerJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn(async () => (mocks.assetRow ? [mocks.assetRow] : [])),
  };

  return {
    default: {
      select: vi.fn(() => selectChain),
    },
    schema: {
      assetTable: {
        id: "id",
        objectKey: "objectKey",
        mimeType: "mimeType",
        filename: "filename",
        surface: "surface",
        createdBy: "createdBy",
        workspaceId: "workspaceId",
        projectId: "projectId",
      },
      projectTable: {
        id: "id",
        isPublic: "isPublic",
        workspaceId: "workspaceId",
      },
      workspaceTable: {
        id: "id",
        archivedAt: "archivedAt",
      },
    },
  };
});

vi.mock("./storage/s3", () => ({
  getPrivateObject: mocks.getPrivateObject,
}));

vi.mock("./utils/authorize-asset-access", () => ({
  authorizeAssetAccess: mocks.authorizeAssetAccess,
  isPublicAsset: mocks.isPublicAsset,
}));

vi.mock("./project/controllers/get-project-icon", () => ({
  default: vi.fn(),
}));

vi.mock("./user/controllers/get-avatar", () => ({
  default: vi.fn(),
}));

import { registerPublicAssetRoutes } from "./public-asset-routes";

describe("GET /asset/{id} caching and ETag", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assetRow = {
      id: "asset-1",
      objectKey: "workspace/w1/project/p1/task/t1/descriptions/pic.webp",
      mimeType: "image/webp",
      filename: "pic.webp",
      surface: "description",
      createdBy: "user-1",
      workspaceId: "w1",
      projectId: "p1",
      isPublic: false,
      workspaceArchived: false,
    };
    mocks.authorizeAssetAccess.mockResolvedValue(undefined);
    mocks.isPublicAsset.mockReturnValue(false);
  });

  function createTestApp() {
    const api = new OpenAPIHono<ApiEnvironment>();
    registerPublicAssetRoutes(api, {
      $ref: "#/components/responses/RateLimit",
    });
    return api;
  }

  it("returns private immutable Cache-Control for private assets", async () => {
    mocks.getPrivateObject.mockResolvedValue({
      body: new Uint8Array([1, 2, 3]),
      contentType: "image/webp",
      contentLength: 3,
      etag: '"abc123"',
      lastModified: new Date("2026-01-01T00:00:00Z"),
    });

    const app = createTestApp();
    const response = await app.request("/asset/asset-1");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(response.headers.get("ETag")).toBe('"abc123"');
  });

  it("returns public immutable Cache-Control for public assets", async () => {
    mocks.isPublicAsset.mockReturnValue(true);
    mocks.getPrivateObject.mockResolvedValue({
      body: new Uint8Array([1, 2, 3]),
      contentType: "image/webp",
      contentLength: 3,
      etag: '"pub123"',
      lastModified: new Date("2026-01-01T00:00:00Z"),
    });

    const app = createTestApp();
    const response = await app.request("/asset/asset-1");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=31536000, immutable",
    );
  });

  it("returns 304 Not Modified with ETag and Cache-Control when If-None-Match matches", async () => {
    const cancel = vi.fn().mockResolvedValue(undefined);
    mocks.getPrivateObject.mockResolvedValue({
      body: { cancel },
      contentType: "image/webp",
      contentLength: 3,
      etag: '"abc123"',
      lastModified: new Date("2026-01-01T00:00:00Z"),
    });

    const app = createTestApp();
    const response = await app.request("/asset/asset-1", {
      headers: { "If-None-Match": '"abc123"' },
    });

    expect(response.status).toBe(304);
    expect(response.headers.get("ETag")).toBe('"abc123"');
    expect(response.headers.get("Cache-Control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
